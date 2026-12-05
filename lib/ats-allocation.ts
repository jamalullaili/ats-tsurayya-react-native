export type Payment = {
  id: number | string;
  kind?: 'P' | 'D';
  nama?: string;
  tgl?: string;
  jumlah: number;
  metode?: string;
  jenis?: 'TU' | 'Lunas';
  niat?: 'TU' | 'Lunas';
  targetIds?: Array<number | string>;
  selectedScope?: boolean;
  scopeAll?: boolean;
  potongan?: boolean;
  [key: string]: any;
};

export type Transaction = {
  id: number | string;
  hari: string;
  barang?: string;
  total?: number;
  [key: string]: any;
};

export type AllocationResult = {
  transactions: Transaction[];
  payments: Payment[];
  cycles: { no: number; trxIds: Array<number | string>; hasTU: boolean; tuMetode: string }[];
};

/**
 * Port of ATS web alokasiInti().
 * It is intentionally pure: it returns calculated copies and never writes to Supabase.
 * Call with a combined, chronological list of one person's Pengecer + Diluar rows
 * and that person's payments from both kinds.
 */
export function allocateAts(
  sourceTransactions: Transaction[],
  sourcePayments: Payment[],
  totalOf: (transaction: Transaction) => number,
  formatDate: (date: string) => string = date => date,
): AllocationResult {
  const pays = sourcePayments.map(source => {
    const c: Payment = { ...source };
    if (c.niat === undefined) c.niat = c.jenis === 'Lunas' ? 'Lunas' : 'TU';
    if (c.niat === 'TU') { c.targetIds = []; c.scopeAll = true; }
    c.ids = [];
    c.alokasiDetail = [];
    c.grupIds = [];
    c.tutupSejak = undefined;
    c.lepas = [];
    c.siklusNos = [];
    return c;
  });
  const list = sourceTransactions.map(source => ({
    ...source, bayar: '', status: 'Belum', tanggal: '', alloc: 0,
    lunas: false, potongan: 0, rincianBayar: [], lastPay: null,
    lunasPay: null, aktif: null, aktifs: [], siklus: [],
    siklusNo: null, baruSiklus: false, siklusTU: false,
  })) as Transaction[];

  const ikut = (t: Transaction, c: Payment) => {
    if (!c.ids.some((id: number | string) => String(id) === String(t.id))) {
      c.ids.push(t.id);
      c.alokasiDetail.push(formatDate(t.hari) + ' (' + (t.barang || '-') + ')');
    }
    t.lastPay = c;
  };
  const sisaOf = (t: Transaction) => Math.max(0, totalOf(t) - Number(t.alloc || 0));
  const lots: { c: Payment; sisa: number }[] = [];
  const tambahLot = (c: Payment, sisa: number) => { if (sisa > 0) lots.push({ c, sisa }); };

  const events = [
    ...list.map(t => ({ key: t.hari || '', type: 0, t })),
    ...pays.map(c => ({ key: c.tgl || '', type: 1, c })),
  ].sort((a, b) => a.key.localeCompare(b.key) || a.type - b.type ||
    (Number('t' in a ? a.t.id : a.c.id) - Number('t' in b ? b.t.id : b.c.id)));

  const cycles: AllocationResult['cycles'] = [];
  let active: AllocationResult['cycles'][number] | null = null;
  const created = new Set<string>();
  const openCycle = () => {
    active = { no: cycles.length + 1, trxIds: [], hasTU: false, tuMetode: 'Cash' };
    cycles.push(active);
  };
  const payLotsToTransaction = (t: Transaction) => {
    if (t.siklusNo == null || t.lunas) return;
    let need = sisaOf(t);
    for (const lot of lots) {
      if (need <= 0) break;
      if (lot.sisa <= 0) continue;
      const amount = Math.min(lot.sisa, need);
      lot.sisa -= amount;
      need -= amount;
      t.alloc += amount;
      t.rincianBayar.push({ payId: lot.c.id, tgl: lot.c.tgl, jumlah: amount, metode: lot.c.metode, jenis: lot.c.niat });
      ikut(t, lot.c);
      if (!lot.c.siklusNos.includes(t.siklusNo)) lot.c.siklusNos.push(t.siklusNo);
    }
  };
  const distributeOpen = () => list.filter(t => !t.lunas && created.has(String(t.id))).forEach(payLotsToTransaction);

  for (const event of events) {
    if ('t' in event) {
      const t = event.t;
      if (!active) openCycle();
      t.siklusNo = active!.no;
      active!.trxIds.push(t.id);
      created.add(String(t.id));
      payLotsToTransaction(t);
      continue;
    }
    const c = event.c;
    if (c.niat !== 'Lunas') {
      if (!active) openCycle();
      active!.hasTU = true;
      active!.tuMetode = c.metode || active!.tuMetode || 'Cash';
      if (!c.siklusNos.includes(active!.no)) c.siklusNos.push(active!.no);
      tambahLot(c, Number(c.jumlah) || 0);
      distributeOpen();
      continue;
    }

    const hasTarget = c.selectedScope === true || (Array.isArray(c.targetIds) && c.targetIds.length > 0);
    const pool = list.filter(t => !t.lunas && created.has(String(t.id)) &&
      (!hasTarget || (c.targetIds || []).some(id => String(id) === String(t.id))));
    if (!pool.length) continue;

    const need = pool.reduce((sum, t) => sum + sisaOf(t), 0);
    const saldo = lots.reduce((sum, lot) => sum + lot.sisa, 0);
    let money = Number(c.jumlah) || 0;
    const potonganOk = !!c.potongan && (need - (saldo + money)) > 0 && (need - (saldo + money)) < 50000;

    for (const t of pool) {
      let remaining = sisaOf(t);
      for (const lot of lots) {
        if (remaining <= 0) break;
        if (lot.sisa <= 0) continue;
        const amount = Math.min(lot.sisa, remaining);
        lot.sisa -= amount;
        remaining -= amount;
        t.alloc += amount;
        t.rincianBayar.push({ payId: lot.c.id, tgl: lot.c.tgl, jumlah: amount, metode: lot.c.metode, jenis: lot.c.niat });
        ikut(t, lot.c);
        if (!lot.c.siklusNos.includes(active!.no)) lot.c.siklusNos.push(active!.no);
      }
      if (remaining > 0 && money > 0) {
        const amount = Math.min(remaining, money);
        money -= amount;
        remaining -= amount;
        t.alloc += amount;
        t.rincianBayar.push({ payId: c.id, tgl: c.tgl, jumlah: amount, metode: c.metode, jenis: 'Lunas' });
        ikut(t, c);
        if (!c.siklusNos.includes(active!.no)) c.siklusNos.push(active!.no);
      }
      if (remaining > 0 && potonganOk) {
        t.potongan = remaining;
        remaining = 0;
      }
      if (remaining <= 0) {
        t.lunas = true;
        t.lunasPay = c;
        ikut(t, c);
        if (!c.siklusNos.includes(active!.no)) c.siklusNos.push(active!.no);
      }
    }

    if (pool.every(t => t.lunas)) {
      const affected = new Set(pool.map(t => t.siklusNo).filter((v): v is number => v != null));
      cycles.forEach(cycle => { if (affected.has(cycle.no)) cycle.hasTU = false; });
    }
    if (active && pool.every(t => t.lunas)) {
      const remainingIds: Array<number | string> = active.trxIds.filter((id: number | string) => !list.find(t => String(t.id) === String(id))?.lunas);
      if (remainingIds.length) {
        const next: AllocationResult['cycles'][number] = { no: cycles.length + 1, trxIds: remainingIds, hasTU: false, tuMetode: 'Cash' };
        cycles.push(next);
        remainingIds.forEach(id => {
          const transaction = list.find(t => String(t.id) === String(id));
          if (transaction) { transaction.siklusNo = next.no; transaction.baruSiklus = true; }
        });
        active.trxIds = active.trxIds.filter((id: number | string) => !remainingIds.includes(id));
        active = next;
      } else active = null;
    }
  }

  const cycleByNo = new Map(cycles.map(cycle => [cycle.no, cycle]));
  list.forEach(t => {
    const cycle = cycleByNo.get(t.siklusNo);
    t.siklusTU = !!(cycle && cycle.hasTU);
    if (t.lunas) {
      t.status = 'Lunas ' + (t.lunasPay?.metode || 'Cash');
      t.tanggal = t.lunasPay?.tgl || '';
      t.aktifs = [];
      t.aktif = null;
      t.siklus = pays.filter(p => p.ids.some((id: number | string) => String(id) === String(t.id)) && p !== t.lunasPay);
      t.potongan = t.potongan || 0;
    } else if (Number(t.alloc) > 0 || t.siklusTU) {
      const ref = t.lastPay;
      t.aktif = ref || null;
      t.aktifs = pays.filter(p => p.niat === 'TU' && (p.siklusNos || []).includes(t.siklusNo));
      t.status = 'TU ' + (ref?.metode || cycle?.tuMetode || 'Cash');
      t.tanggal = ref?.tgl || '';
      t.potongan = 0;
    } else {
      t.status = 'Belum';
      t.tanggal = '';
      t.potongan = 0;
    }
    t.bayar = Number(t.alloc) > 0 ? t.alloc : '';
  });
  pays.forEach(c => {
    c.jenis = c.niat === 'Lunas' ? 'Lunas' : 'TU';
    c.sisaTU = lots.find(lot => lot.c === c)?.sisa || 0;
  });
  return { transactions: list, payments: pays, cycles };
}
