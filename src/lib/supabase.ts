import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '';

/** Falso quando o arquivo .env ainda não foi preenchido. */
export const isSupabaseConfigured = url.startsWith('https://') && key.length > 20;

export const supabase = createClient(isSupabaseConfigured ? url : 'https://placeholder.supabase.co', isSupabaseConfigured ? key : 'placeholder-key', {
  auth: {
    // No servidor (renderização web estática) não há armazenamento.
    storage: Platform.OS === 'web' && typeof window === 'undefined' ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    // No navegador, o retorno do login com Google chega na própria URL (?code=...).
    detectSessionInUrl: Platform.OS === 'web',
    flowType: 'pkce',
  },
});

// Só renova o token enquanto o app está em primeiro plano (recomendação do Supabase para apps móveis).
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
