import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { getAtsSession, signInAts, signOutAts, loadAtsDatabase } from '../../lib/ats-cloud';
import { buildAtsState } from '../../lib/ats-state';
import {
  View, Text, ScrollView, Pressable, StyleSheet,
  SafeAreaView, Image, TextInput, ActivityIndicator,
} from 'react-native';


const NAVY = '#0b2f5b';
const money = (n: number) =>
  'Rp ' + n.toLocaleString('id-ID');

const pad = (n: number) => String(n).padStart(2, '0');


function MenuIcon({ name }: { name: string }) {
  const paths: Record<string, string> = {
    'shopping-cart-2-fill':
      'M3 3h2l2.2 11.5a2 2 0 0 0 2 1.6h9.6a2 2 0 0 0 1.9-1.4L23 8H7 M10 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2 M19 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2',
    'receipt':
      'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6 M9 16h4',
    'file-edit-fill':
      'M6 3h9l4 4v6 M15 3v5h5 M6 3v18h7 M14 18l6-6 3 3-6 6-4 1z',
    'printer-fill':
      'M7 8V3h10v5 M7 17H4V9h16v8h-3 M7 14h10v7H7z M17 11h.01',
    'chart-line-up':
      'M3 3v18h19 M6 16l5-5 4 3 7-8 M17 6h5v5',
    'hand-coin-fill':
      'M3 12h5l3 3h5l4-4a2 2 0 0 0-3-3l-4 2H9 M3 12v8h5l3 1h7l4-7 M14 5a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
  };

  return (
    <Svg width={27} height={27} viewBox="0 0 26 26">
      <Path
        d={paths[name] || paths['receipt']}
        fill="none"
        stroke="#0b2f5b"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default function DashboardScreen() {
  const router = useRouter();
  const today = new Date();
  const [selected, setSelected] = useState(today);
  const [month, setMonth] = useState(
    new Date(today.getFullYear(), today.getMonth(), 1)
  );

  const days = useMemo(() => {
    const offset = (new Date(
      month.getFullYear(), month.getMonth(), 1
    ).getDay() + 6) % 7;

    const total = new Date(
      month.getFullYear(), month.getMonth() + 1, 0
    ).getDate();

    const result: (number | null)[] = Array(offset).fill(null);
    for (let i = 1; i <= total; i++) result.push(i);
    return result;
  }, [month]);

  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  const monthLabel = month.toLocaleDateString('id-ID', {
    month: 'long', year: 'numeric',
  });

  const dateLabel = selected.toLocaleDateString('id-ID', {
    weekday: 'long', day: 'numeric',
    month: 'long', year: 'numeric',
  });

  const [cloudEmail, setCloudEmail] = useState('');
  const [cloudPassword, setCloudPassword] = useState('');
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudMessage, setCloudMessage] = useState('Belum tersambung');
  const [cloudUser, setCloudUser] = useState<string | null>(null);
  const [cloudCounts, setCloudCounts] = useState<{ pengirim: number; barang: number; trx: number; diluar: number } | null>(null);

  const readCloud = async () => {
    setCloudBusy(true);
    try {
      const session = await getAtsSession();
      if (!session) {
        setCloudUser(null);
        setCloudMessage('Silakan masuk untuk memuat data Supabase.');
        return;
      }
      const db = await loadAtsDatabase();
      const state = buildAtsState(db);
      setCloudUser(session.user.email || 'Akun tersambung');
      setCloudCounts({
        pengirim: state.pengirim.length,
        barang: state.barang.length,
        trx: state.trx.length,
        diluar: state.diluar.length,
      });
      setCloudMessage('Data berhasil dibaca. Mode aman: belum ada perubahan yang dikirim ke cloud.');
    } catch (e: any) {
      setCloudMessage(e?.message || 'Gagal menghubungkan Supabase.');
    } finally {
      setCloudBusy(false);
    }
  };

  useEffect(() => { readCloud(); }, []);

  const loginCloud = async () => {
    if (!cloudEmail.trim() || !cloudPassword) {
      setCloudMessage('Masukkan email dan kata sandi Supabase.');
      return;
    }
    setCloudBusy(true);
    try {
      await signInAts(cloudEmail, cloudPassword);
      setCloudPassword('');
      await readCloud();
    } catch (e: any) {
      setCloudMessage(e?.message || 'Login gagal.');
      setCloudBusy(false);
    }
  };

  const logoutCloud = async () => {
    setCloudBusy(true);
    try {
      await signOutAts();
      setCloudUser(null);
      setCloudCounts(null);
      setCloudMessage('Berhasil keluar dari akun.');
    } catch (e: any) {
      setCloudMessage(e?.message || 'Gagal keluar.');
    } finally {
      setCloudBusy(false);
    }
  };

  const menus = [
    { iconSet: 'remix', icon: 'shopping-cart-2-fill', title: 'Penjualan', desc: 'Catatan transaksi' },
    { iconSet: 'phosphor', icon: 'receipt', title: 'Bon', desc: 'Tagihan dan pembayaran' },
    { iconSet: 'remix', icon: 'file-edit-fill', title: 'Nota', desc: 'Rincian tagihan' },
    { iconSet: 'remix', icon: 'printer-fill', title: 'Cetak Bon', desc: 'Cetak bukti transaksi' },
    { iconSet: 'phosphor', icon: 'chart-line-up', title: 'Laba', desc: 'Rekap keuntungan' },
    { iconSet: 'remix', icon: 'hand-coin-fill', title: 'Uang Makan', desc: 'Catatan uang makan' },
  ];

  return (
    <SafeAreaView style={s.safe}>

      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={s.blueGlow} />
        <View style={s.pinkGlow} />
        <View style={s.greenGlow} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.content}
      >
        {/* HEADER */}
        <View style={s.header}>
          <View>
            <Text style={s.caption}>APLIKASI CATATAN DAGANG</Text>
            <Text style={s.brand}>ATS-TSURAYYA</Text>
          </View>
          <View style={s.datePill}>
            <Text style={s.datePillText}>
              📅 {pad(today.getDate())}/{pad(today.getMonth() + 1)}
            </Text>
          </View>
        </View>

        {/* BISMILLAH */}
        <Text style={s.bismillah}>
          بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
        </Text>

        {/* IDENTITAS USAHA */}
        <View style={s.identity}>
          <Image
            source={require('../../assets/images/ats-logo.png')}
            style={s.logoImage}
            resizeMode="contain"
          />
          <View style={s.identityText}>
            <Text style={s.businessName}>ATS-TSURAYYA</Text>
            <Text style={s.tagline}>
              Supplier dan Distributor Hasil Bumi
            </Text>
            <Text style={s.block}>BLOK H NO. 54</Text>
            <Text style={s.address}>
              Pasar Induk Sayur Mayur Kramat Jati -
            </Text>
            <Text style={s.address}>
              Jakarta Timur - DKI Jakarta
            </Text>
          </View>
        </View>

        {/* KALENDER */}
        <View style={s.card}>
          <Text style={s.sectionTitle}>Buka catatan</Text>
          <Text style={s.muted}>
            Pilih tanggal untuk membuka catatan penjualan pada hari itu.
          </Text>

          <View style={s.monthRow}>
            <Pressable
              style={s.arrow}
              onPress={() => setMonth(new Date(
                month.getFullYear(), month.getMonth() - 1, 1
              ))}
            >
              <Text style={s.arrowText}>‹</Text>
            </Pressable>

            <Text style={s.monthTitle}>{monthLabel}</Text>

            <Pressable
              style={s.arrow}
              onPress={() => setMonth(new Date(
                month.getFullYear(), month.getMonth() + 1, 1
              ))}
            >
              <Text style={s.arrowText}>›</Text>
            </Pressable>
          </View>

          <View style={s.calendar}>
            {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(d => (
              <Text key={d} style={s.weekday}>{d}</Text>
            ))}

            {days.map((day, i) => {
              if (day === null) {
                return <View key={`empty-${i}`} style={s.day} />;
              }

              const date = new Date(
                month.getFullYear(), month.getMonth(), day
              );
              const active = sameDay(date, selected);
              const isToday = sameDay(date, today);

              return (
                <Pressable
                  key={`${month.getMonth()}-${day}`}
                  onPress={() => setSelected(date)}
                  style={[
                    s.day,
                    active && s.dayActive,
                    !active && isToday && s.dayToday,
                  ]}
                >
                  <Text style={[
                    s.dayText,
                    active && s.dayTextActive,
                  ]}>
                    {day}
                  </Text>
                  {isToday && !active && <View style={s.todayDot} />}
                </Pressable>
              );
            })}
          </View>

          <View style={s.selectedBox}>
            <Text style={s.selectedCaption}>Tanggal dipilih</Text>
            <Text style={s.selectedText}>{dateLabel}</Text>
          </View>

          <Text style={s.hint}>
            Pilih tanggal, lalu buka catatan penjualan untuk melihat transaksi pada hari tersebut.
          </Text>
        </View>

        {/* PENYIMPANAN */}
        <View style={s.card}>
          <View style={s.storageRow}>
            <Text style={s.storageIcon}>☁️</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.sectionTitle}>Penyimpanan & Cadangan</Text>
              <Text style={s.muted}>
                Persiapan penyimpanan lokal dan cloud
              </Text>
            </View>
            <Text style={s.chevron}>›</Text>
          </View>
          <Text style={s.storageNote}>
            Data cloud dibaca dari Supabase. Perubahan transaksi belum diaktifkan.
          </Text>
        </View>

        {/* SUPABASE */}
        <View style={s.card}>
          <View style={s.storageRow}>
            <View style={[s.cloudStatusDot, { backgroundColor: cloudUser ? '#10b981' : '#f59e0b' }]} />
            <View style={{ flex: 1 }}>
              <Text style={s.sectionTitle}>Supabase Cloud</Text>
              <Text style={s.muted}>{cloudUser || 'Belum login'}</Text>
            </View>
            <Pressable onPress={readCloud} disabled={cloudBusy}>
              <Text style={s.linkText}>Muat ulang</Text>
            </Pressable>
          </View>
          {!cloudUser ? (
            <>
              <TextInput value={cloudEmail} onChangeText={setCloudEmail} placeholder="Email akun Supabase" autoCapitalize="none" keyboardType="email-address" style={s.cloudInput} />
              <TextInput value={cloudPassword} onChangeText={setCloudPassword} placeholder="Kata sandi" secureTextEntry style={s.cloudInput} />
              <Pressable style={s.cloudButton} onPress={loginCloud} disabled={cloudBusy}>
                {cloudBusy ? <ActivityIndicator color="#fff" /> : <Text style={s.cloudButtonText}>Masuk dan baca data</Text>}
              </Pressable>
            </>
          ) : (
            <>
              {cloudCounts && <Text style={s.cloudCounts}>Pengirim {cloudCounts.pengirim}  ·  Barang {cloudCounts.barang}  ·  Transaksi {cloudCounts.trx}  ·  Diluar {cloudCounts.diluar}</Text>}
              <Pressable style={s.cloudLogout} onPress={logoutCloud} disabled={cloudBusy}><Text style={s.cloudLogoutText}>Keluar</Text></Pressable>
            </>
          )}
          <Text style={s.storageNote}>{cloudBusy ? 'Menghubungkan…' : cloudMessage}</Text>
          <Text style={s.hint}>Tahap ini hanya membaca data. Belum ada fungsi tambah, edit, hapus, atau sinkronisasi balik.</Text>
        </View>

        {/* MENU */}
        <View style={s.card}>
          <Text style={s.sectionTitle}>Menu</Text>
          <View style={s.menuGrid}>
            {menus.map(item => (
              <Pressable
                key={item.title}
                onPress={() => { if (item.title === 'Penjualan') router.push({ pathname: '/penjualan', params: { date: selected.toLocaleDateString('sv-SE') } }); }}
                style={({ pressed }) => [
                  s.menuItem, pressed && { opacity: 0.7 },
                ]}
              >
                <View style={s.menuIcon}>
                  <MenuIcon name={item.icon} />
                </View>
                <Text style={s.menuTitle}>{item.title}</Text>
                <Text style={s.menuDesc}>{item.desc}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* LABA BULANAN */}
        <View style={s.card}>
          <View style={s.sectionHeader}>
            <Text style={s.sectionTitle}>Laba per bulan</Text>
            <Text style={s.linkText}>Lihat semua ›</Text>
          </View>
          <View style={s.tableHeader}>
            <Text style={[s.tableText, { flex: 1 }]}>Bulan</Text>
            <Text style={[s.tableText, { width: 55 }]}>Hari</Text>
            <Text style={[s.tableText, { flex: 1, textAlign: 'right' }]}>
              Laba
            </Text>
          </View>
          <Text style={s.emptyText}>Belum ada data.</Text>
        </View>

        {/* BELUM BAYAR */}
        <View style={s.card}>
          <Text style={s.muted}>BELUM BAYAR</Text>
          <Text style={s.unpaidValue}>—</Text>
          <Text style={s.hint}>
            Ringkasan tagihan akan dihitung dari data transaksi.
          </Text>
        </View>

        <Text style={s.footer}>
          ATS-TSURAYYA · Catatan Dagang
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#e8edf7' },
  content: { padding: 16, paddingBottom: 35 },
  blueGlow: {
    position: 'absolute', width: 330, height: 330,
    borderRadius: 200, backgroundColor: '#93c5fd',
    opacity: 0.34, top: -170, left: -140,
  },
  pinkGlow: {
    position: 'absolute', width: 330, height: 330,
    borderRadius: 200, backgroundColor: '#f9a8d4',
    opacity: 0.30, top: 80, right: -190,
  },
  greenGlow: {
    position: 'absolute', width: 380, height: 380,
    borderRadius: 220, backgroundColor: '#6ee7b7',
    opacity: 0.27, bottom: -180, left: 20,
  },
  header: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginBottom: 18,
  },
  caption: {
    color: '#64748b', fontSize: 9,
    fontWeight: '800', letterSpacing: 1.1,
  },
  brand: { color: NAVY, fontSize: 21, fontWeight: '900' },
  datePill: {
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderRadius: 12, padding: 10,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)',
  },
  datePillText: { color: NAVY, fontSize: 11, fontWeight: '700' },
  bismillah: {
    textAlign: 'center', color: '#111827',
    fontSize: 27, marginBottom: 18,
  },
  identity: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.78)',
    borderRadius: 24, borderTopWidth: 4, borderTopColor: NAVY,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.95)',
    padding: 17, marginBottom: 18,
    shadowColor: NAVY, shadowOpacity: 0.10,
    shadowRadius: 18, shadowOffset: { width: 0, height: 7 },
    elevation: 3,
  },
  logo: {
    width: 68, height: 68, borderRadius: 19,
    backgroundColor: NAVY, alignItems: 'center',
    justifyContent: 'center', marginRight: 13,
  },
  logoImage: {
    width: 82,
    height: 82,
    marginRight: 10,
  },
  identityText: { flex: 1 },
  businessName: {
    color: NAVY, fontSize: 21,
    fontWeight: '900', letterSpacing: -0.5,
  },
  tagline: { color: '#475569', fontSize: 10, fontWeight: '600' },
  block: { color: NAVY, fontSize: 15, fontWeight: '900', marginTop: 7 },
  address: { color: '#475569', fontSize: 9, marginTop: 2 },
  card: {
    backgroundColor: 'rgba(255,255,255,0.70)',
    borderRadius: 21, borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.88)',
    padding: 16, marginBottom: 15,
    shadowColor: '#334155', shadowOpacity: 0.10,
    shadowRadius: 15, shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  sectionTitle: { color: NAVY, fontSize: 15, fontWeight: '800' },
  muted: { color: '#64748b', fontSize: 11, marginTop: 4, lineHeight: 17 },
  monthRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginTop: 17, marginBottom: 12,
  },
  arrow: {
    width: 35, height: 33, borderRadius: 11,
    backgroundColor: 'rgba(230,238,249,0.9)',
    alignItems: 'center', justifyContent: 'center',
  },
  arrowText: { color: NAVY, fontSize: 25, lineHeight: 29 },
  monthTitle: {
    color: NAVY, fontSize: 14,
    fontWeight: '800', textTransform: 'capitalize',
  },
  calendar: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: {
    width: '14.2857%', textAlign: 'center',
    color: '#64748b', fontSize: 10,
    fontWeight: '700', paddingBottom: 8,
  },
  day: {
    width: '14.2857%', height: 42,
    alignItems: 'center', justifyContent: 'center',
    borderRadius: 11, marginBottom: 3,
  },
  dayActive: {
    backgroundColor: NAVY,
    shadowColor: NAVY, shadowOpacity: 0.2,
    shadowRadius: 6, elevation: 2,
  },
  dayToday: { backgroundColor: '#dbeafe' },
  dayText: { color: '#475569', fontSize: 12, fontWeight: '600' },
  dayTextActive: { color: '#fff', fontWeight: '900' },
  todayDot: {
    position: 'absolute', bottom: 4,
    width: 5, height: 5, borderRadius: 4,
    backgroundColor: '#10b981',
  },
  selectedBox: {
    backgroundColor: 'rgba(230,238,249,0.85)',
    padding: 11, borderRadius: 12, marginTop: 11,
  },
  selectedCaption: { color: '#64748b', fontSize: 10 },
  selectedText: {
    color: NAVY, fontSize: 12,
    fontWeight: '800', marginTop: 3,
    textTransform: 'capitalize',
  },
  hint: { color: '#64748b', fontSize: 10, lineHeight: 15, marginTop: 10 },
  storageRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  storageIcon: {
    width: 43, height: 43, borderRadius: 13,
    backgroundColor: '#e6eef9', textAlign: 'center',
    textAlignVertical: 'center', fontSize: 22,
  },
  chevron: { color: '#64748b', fontSize: 25 },
  cloudStatusDot: { width: 10, height: 10, borderRadius: 8, marginRight: 2 },
  cloudInput: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#dbe3ee', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, marginTop: 10, color: NAVY, fontSize: 13 },
  cloudButton: { backgroundColor: NAVY, borderRadius: 12, padding: 13, alignItems: 'center', marginTop: 10 },
  cloudButtonText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  cloudCounts: { color: NAVY, fontSize: 11, fontWeight: '700', marginTop: 12, lineHeight: 18 },
  cloudLogout: { alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, backgroundColor: '#fee2e2', marginTop: 10 },
  cloudLogoutText: { color: '#991b1b', fontWeight: '700', fontSize: 11 },
  storageNote: {
    color: '#64748b', fontSize: 10,
    lineHeight: 15, marginTop: 11,
  },
  menuGrid: {
    flexDirection: 'row', flexWrap: 'wrap',
    justifyContent: 'space-between', marginTop: 13,
  },
  menuItem: {
    width: '48.5%', minHeight: 112,
    backgroundColor: 'rgba(255,255,255,0.56)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)',
    borderRadius: 17, padding: 12, marginBottom: 9,
  },
  menuIcon: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: { color: NAVY, fontSize: 13, fontWeight: '800', marginTop: 7 },
  menuDesc: { color: '#64748b', fontSize: 10, marginTop: 3 },
  sectionHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 14,
  },
  linkText: { color: NAVY, fontSize: 11, fontWeight: '700' },
  tableHeader: {
    flexDirection: 'row', paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: '#dbe3ee',
  },
  tableText: {
    color: '#64748b', fontSize: 10,
    fontWeight: '800', textTransform: 'uppercase',
  },
  emptyText: {
    color: '#94a3b8', textAlign: 'center',
    fontSize: 11, paddingVertical: 18,
  },
  unpaidValue: {
    color: '#be123c', fontSize: 25,
    fontWeight: '900', marginTop: 5,
  },
  footer: {
    textAlign: 'center', color: '#64748b',
    fontSize: 10, marginTop: 8,
  },
});
