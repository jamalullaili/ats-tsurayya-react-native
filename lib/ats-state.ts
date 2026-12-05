import type { AtsDatabase, AtsRow } from './ats-cloud';

const n = (v: unknown) => Number(v) || 0;
const oldId = (r: AtsRow) => Number(r.id_lama);

/** Convert database rows into the legacy ATS application state shape.
 * This is a direct TypeScript port of the mapping in supabase-state.js. */
export function buildAtsState(d: AtsDatabase) {
  const pengirimById = new Map(d.pengirim.map(r => [r.id, r]));
  const barangById = new Map(d.barang_masuk.map(r => [r.id, r]));
  const trxById = new Map(d.transaksi_pengecer.map(r => [r.id, r]));
  const diluarById = new Map(d.diluar.map(r => [r.id, r]));
  const pembayaranById = new Map(d.pembayaran.map(r => [r.id, r]));
  const anakById = new Map(d.uang_makan_anak.map(r => [r.id, r]));

  const lapakBayar = new Map<string, number>();
  const targetPerBayar = new Map<string, number[]>();
  for (const row of d.pembayaran_rincian) {
    if (!pembayaranById.has(row.pembayaran_id)) continue;
    if (row.jenis_transaksi === 'L') {
      lapakBayar.set(row.transaksi_id, n(row.jumlah));
      continue;
    }
    const ref = row.jenis_transaksi === 'D'
      ? diluarById.get(row.transaksi_id)
      : trxById.get(row.transaksi_id);
    if (!ref) continue;
    const key = String(row.pembayaran_id);
    if (!targetPerBayar.has(key)) targetPerBayar.set(key, []);
    targetPerBayar.get(key)!.push(oldId(ref));
  }

  const allDays = [
    ...d.transaksi_pengecer, ...d.barang_masuk, ...d.pengirim, ...d.diluar,
  ].map(r => r.hari).filter(Boolean);
  const mealDates = [...d.uang_makan_bayar.map(r => r.tanggal), ...d.uang_makan_absen.map(r => r.hari)].filter(Boolean).sort();

  return {
    days: [...new Set(allDays)].sort(),
    currentDay: new Date().toLocaleDateString('sv-SE'),
    pengirim: d.pengirim.map(r => ({
      id: oldId(r), hari: r.hari, nama: r.nama, jenis: r.jenis, ongkos: n(r.ongkos),
    })),
    barang: d.barang_masuk.map(r => {
      const p = pengirimById.get(r.pengirim_id);
      return { id: oldId(r), hari: r.hari, pengirim: p?.nama || '', nama: r.nama, dus: n(r.dus), qty: n(r.qty), modal: n(r.modal) };
    }),
    trx: d.transaksi_pengecer.map(r => {
      const b = barangById.get(r.barang_masuk_id);
      const p = b ? pengirimById.get(b.pengirim_id) : undefined;
      const lapak = String(r.jenis || '').startsWith('Lapak');
      return {
        id: oldId(r), hari: r.hari, pengirim: p?.nama || '', barang: b?.nama || '',
        jenis: r.jenis, pengecer: r.pengecer, qty: n(r.qty), harga: n(r.harga), total: n(r.total),
        bayar: lapak ? (lapakBayar.has(r.id) ? lapakBayar.get(r.id) : n(r.total)) : '',
        status: '', tanggal: '',
      };
    }),
    diluar: d.diluar.map(r => ({
      id: oldId(r), hari: r.hari, nama: r.nama, mode: r.mode, nominal: n(r.nominal), items: r.items || [],
    })),
    pembayaran: d.pembayaran.filter(r => r.kind !== 'L').map(r => {
      const lunas = r.niat === 'Lunas';
      const targetTable = r.kind === 'D' ? diluarById : trxById;
      const targetIds = lunas ? (targetPerBayar.get(String(r.id)) || (r.target_ids || []).map((id: string) => {
        const row = targetTable.get(id);
        return row ? Number(row.id_lama) : null;
      }).filter((id: number | null) => id !== null)) : [];
      return {
        id: oldId(r), kind: r.kind, nama: r.nama, tgl: r.tgl, jumlah: n(r.jumlah),
        metode: r.metode, jenis: lunas ? 'Lunas' : 'TU', niat: lunas ? 'Lunas' : 'TU',
        potongan: !!r.potongan, targetIds, selectedScope: lunas, scopeAll: !lunas, grupId: r.grup_id || null,
      };
    }),
    setoran: [],
    pembayaranP: d.setoran_pengirim.map(r => {
      const p = pengirimById.get(r.pengirim_id);
      return {
        id: oldId(r), supplier: p?.nama || '', tgl: r.tanggal, jumlah: n(r.jumlah),
        metode: r.metode, ket: r.metode === 'Tf' ? 'TF' : 'Cash', niat: r.niat,
        potongan: !!r.potongan, targetIds: r.tanggal_tagihan?.length ? r.tanggal_tagihan : [r.hari],
      };
    }),
    notaPecah: (() => {
      const out: Record<string, { pieces: { id: number; qty: number; modal: number }[] }> = {};
      for (const r of [...d.pecahan_nota].sort((a, b) => n(a.urutan) - n(b.urutan))) {
        const b = barangById.get(r.barang_masuk_id);
        if (!b) continue;
        const key = String(b.id_lama);
        out[key] ||= { pieces: [] };
        out[key].pieces.push({ id: n(r.urutan), qty: n(r.qty), modal: n(r.modal) });
      }
      return out;
    })(),
    riwayat: d.riwayat.map(r => ({
      id: oldId(r),
      waktu: new Date(r.waktu).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
      nama: r.nama, teks: r.teks,
    })),
    anakBuah: d.uang_makan_anak.map(r => ({ id: r.id_lama, nama: r.nama })),
    bayarMakan: d.uang_makan_bayar.map(r => ({
      id: oldId(r), anakId: anakById.get(r.anak_id)?.id_lama, tanggal: r.tanggal, jumlah: n(r.jumlah),
    })),
    absenMakan: d.uang_makan_absen.filter(r => r.tidak_hadir).map(r => ({
      id: oldId(r), hari: r.hari, anakId: anakById.get(r.anak_id)?.id_lama,
    })),
    makanMulai: mealDates[0] || '',
  };
}
