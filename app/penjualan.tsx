import React, { useEffect, useMemo, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { getAtsSession, loadAtsDatabase } from '../lib/ats-cloud';
import { buildAtsState } from '../lib/ats-state';
const NAVY='#0b2f5b';
const money=(n:number)=>'Rp '+(Number(n)||0).toLocaleString('id-ID');
const todayIso=()=>new Date().toLocaleDateString('sv-SE');
export default function PenjualanScreen(){
 const router=useRouter(); const params=useLocalSearchParams<{date?:string}>();
 const date=typeof params.date==='string'?params.date:todayIso();
 const [busy,setBusy]=useState(true),[error,setError]=useState('');
 const [trx,setTrx]=useState<any[]>([]),[diluar,setDiluar]=useState<any[]>([]);
 useEffect(()=>{let alive=true;(async()=>{setBusy(true);setError('');try{
  const session=await getAtsSession(); if(!session) throw new Error('Silakan masuk melalui menu Supabase di halaman utama terlebih dahulu.');
  const db=await loadAtsDatabase(); const state=buildAtsState(db);
  if(alive){setTrx(state.trx.filter((r:any)=>r.hari===date));setDiluar(state.diluar.filter((r:any)=>r.hari===date));}
 }catch(e:any){if(alive)setError(e?.message||'Gagal memuat catatan penjualan.');}finally{if(alive)setBusy(false);}})();return()=>{alive=false;};},[date]);
 const totalPengecer=useMemo(()=>trx.reduce((s,r)=>s+(Number(r.total)||0),0),[trx]);
 const totalDiluar=useMemo(()=>diluar.reduce((s,r)=>s+(Number(r.nominal)||0),0),[diluar]);
 const label=new Date(date+'T00:00:00').toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
 return <SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.content}>
  <View style={s.top}><Pressable onPress={()=>router.back()} style={s.back}><Text style={s.backText}>‹</Text></Pressable><View style={{flex:1}}><Text style={s.kicker}>ATS-TSURAYYA</Text><Text style={s.title}>Penjualan</Text><Text style={s.date}>{label}</Text></View></View>
  {busy?<View style={s.center}><ActivityIndicator size="large" color={NAVY}/><Text style={s.muted}>Memuat catatan…</Text></View>:error?<View style={s.card}><Text style={s.errorTitle}>Belum dapat memuat data</Text><Text style={s.muted}>{error}</Text><Pressable style={s.primary} onPress={()=>router.replace('/')}><Text style={s.primaryText}>Kembali ke halaman utama</Text></Pressable></View>:<>
   <View style={s.summary}><View style={s.summaryCell}><Text style={s.summaryLabel}>Pengecer</Text><Text style={s.summaryValue}>{money(totalPengecer)}</Text><Text style={s.summarySub}>{trx.length} transaksi</Text></View><View style={s.summaryCell}><Text style={s.summaryLabel}>Diluar</Text><Text style={s.summaryValue}>{money(totalDiluar)}</Text><Text style={s.summarySub}>{diluar.length} transaksi</Text></View></View>
   <View style={s.card}><Text style={s.section}>Penjualan Pengecer</Text>{trx.length===0?<Text style={s.empty}>Belum ada transaksi pengecer pada tanggal ini.</Text>:trx.map(r=><View key={String(r.id)} style={s.item}><View style={s.itemHead}><Text style={s.name}>{r.pengecer||'Pengecer'}</Text><Text style={s.amount}>{money(r.total)}</Text></View><Text style={s.detail}>{r.barang||'Barang'} · {r.jenis||'Penjualan'}</Text><Text style={s.detail}>{Number(r.qty||0).toLocaleString('id-ID')} × {money(r.harga)}</Text></View>)}</View>
   <View style={s.card}><Text style={s.section}>Penjualan Diluar</Text>{diluar.length===0?<Text style={s.empty}>Belum ada transaksi diluar pada tanggal ini.</Text>:diluar.map(r=><View key={String(r.id)} style={s.item}><View style={s.itemHead}><Text style={s.name}>{r.nama||'Pembeli'}</Text><Text style={s.amount}>{money(r.nominal)}</Text></View><Text style={s.detail}>{r.mode||'Transaksi diluar'}</Text></View>)}</View>
   <Text style={s.note}>Tampilan ini masih mode baca. Belum ada tombol tambah, edit, hapus, atau perubahan data cloud.</Text>
  </>}
 </ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:'#e8edf7'},content:{padding:16,paddingBottom:35},top:{flexDirection:'row',alignItems:'center',marginBottom:18,gap:12},
 back:{width:42,height:42,borderRadius:14,backgroundColor:'#fff',alignItems:'center',justifyContent:'center'},backText:{color:NAVY,fontSize:32,lineHeight:35},
 kicker:{color:'#64748b',fontSize:9,fontWeight:'800',letterSpacing:1},title:{color:NAVY,fontSize:23,fontWeight:'900'},date:{color:'#64748b',fontSize:11,textTransform:'capitalize',marginTop:2},
 center:{padding:35,alignItems:'center',gap:12},card:{backgroundColor:'rgba(255,255,255,0.82)',borderRadius:20,borderWidth:1,borderColor:'#fff',padding:16,marginBottom:14},
 summary:{flexDirection:'row',gap:10,marginBottom:14},summaryCell:{flex:1,backgroundColor:'#fff',borderRadius:17,padding:14,borderWidth:1,borderColor:'#fff'},
 summaryLabel:{color:'#64748b',fontSize:10,fontWeight:'700'},summaryValue:{color:NAVY,fontSize:16,fontWeight:'900',marginTop:7},summarySub:{color:'#64748b',fontSize:10,marginTop:3},
 section:{color:NAVY,fontSize:15,fontWeight:'900',marginBottom:8},empty:{color:'#94a3b8',fontSize:11,paddingVertical:15,textAlign:'center'},
 item:{paddingVertical:12,borderTopWidth:1,borderTopColor:'#e5eaf2'},itemHead:{flexDirection:'row',justifyContent:'space-between',gap:8,alignItems:'center'},name:{color:'#1e293b',fontSize:12,fontWeight:'800',flex:1},
 amount:{color:NAVY,fontSize:12,fontWeight:'900'},detail:{color:'#64748b',fontSize:10,marginTop:4},muted:{color:'#64748b',fontSize:11,lineHeight:17,marginTop:6},
 errorTitle:{color:'#991b1b',fontWeight:'900',fontSize:14},primary:{backgroundColor:NAVY,padding:12,borderRadius:12,alignItems:'center',marginTop:14},primaryText:{color:'#fff',fontWeight:'800',fontSize:11},
 note:{color:'#64748b',fontSize:10,lineHeight:15,textAlign:'center',marginVertical:10}
});