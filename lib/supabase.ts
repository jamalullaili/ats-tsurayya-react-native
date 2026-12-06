import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// Konfigurasi publik yang sama dengan aplikasi web ATS-TSURAYYA.
// Kunci publishable/anon memang digunakan di sisi klien; keamanan tetap diatur oleh RLS.
const SUPABASE_URL = 'https://whxvywscqqvahiiszbkh.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_HdqAnyzcioy4VzMH8JDZ-A_6xkCpilT';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL || SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || SUPABASE_PUBLISHABLE_KEY;

export const supabase = createClient(url, anonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
