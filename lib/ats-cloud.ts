import { supabase } from './supabase';

export const ATS_TABLES = [
  'pengirim', 'barang_masuk', 'transaksi_pengecer', 'diluar',
  'pembayaran', 'pembayaran_rincian', 'setoran_pengirim', 'pecahan_nota',
  'uang_makan_anak', 'uang_makan_bayar', 'uang_makan_absen', 'riwayat',
] as const;

export type AtsTable = typeof ATS_TABLES[number];
export type AtsRow = Record<string, any>;
export type AtsDatabase = Record<AtsTable, AtsRow[]>;

export async function signInAts(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(error.message);
  return data.user;
}

export async function signOutAts() {
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error(error.message);
}

export async function getAtsSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw new Error(error.message);
  return data.session;
}

/** Read-only initial sync. Rows are fetched in pages and filtered using the same
 * soft-delete flag as the web application. No cloud writes happen here. */
export async function loadAtsDatabase(): Promise<AtsDatabase> {
  const result = {} as AtsDatabase;
  for (const table of ATS_TABLES) {
    const rows: AtsRow[] = [];
    const pageSize = 1000;
    for (let from = 0; ; from += pageSize) {
      const { data, error } = await supabase
        .from(table)
        .select('*')
        .eq('dihapus', false)
        .order('dibuat_pada', { ascending: true })
        .order('id', { ascending: true })
        .range(from, from + pageSize - 1);
      if (error) throw new Error(table + ': ' + error.message);
      rows.push(...(data || []));
      if (!data || data.length < pageSize) break;
    }
    if (rows.length && rows.every(row => row.id_lama != null && /^\\d+$/.test(String(row.id_lama)))) {
      rows.sort((a, b) => Number(a.id_lama) - Number(b.id_lama));
    }
    result[table] = rows;
  }
  return result;
}
