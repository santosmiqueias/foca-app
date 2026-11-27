import { makeRedirectUri } from 'expo-auth-session';
import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { cancelAllReminders } from './notifications';
import { supabase } from './supabase';

WebBrowser.maybeCompleteAuthSession();

/** Endereço para onde o Google devolve o usuário. Precisa estar em Auth → URL Configuration no Supabase. */
export const redirectTo =
  Platform.OS === 'web' && typeof window !== 'undefined'
    ? `${window.location.origin}${process.env.EXPO_PUBLIC_BASE_URL ?? ''}/`
    : makeRedirectUri({ scheme: 'foca', path: 'auth/callback' });

/** Traduz os erros mais comuns do Supabase para mensagens claras. */
export function friendlyAuthError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? '');
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) return 'E-mail ou senha incorretos.';
  if (lower.includes('email not confirmed')) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.';
  if (lower.includes('user already registered')) return 'Já existe uma conta com esse e-mail. Tente entrar.';
  if (lower.includes('password should be at least')) return 'A senha precisa ter pelo menos 8 caracteres.';
  if (lower.includes('token has expired') || lower.includes('otp')) return 'Código inválido ou expirado. Peça um novo.';
  if (lower.includes('rate limit') || lower.includes('security purposes')) return 'Muitas tentativas. Aguarde um minuto e tente de novo.';
  if (lower.includes('network') || lower.includes('fetch')) return 'Sem conexão com a internet. Verifique e tente novamente.';
  if (lower.includes('canceled') || lower.includes('cancelled')) return '';
  return message || 'Algo deu errado. Tente novamente.';
}

/** Login com Google pelo navegador do sistema (Android e iPhone). */
export async function signInWithGoogle() {
  // No navegador: redireciona a página para o Google e volta para o app já conectado.
  if (Platform.OS === 'web') {
    const framed = typeof window !== 'undefined' && window.top !== window.self;
    // Dentro da moldura de iPhone o Google não abre (bloqueia iframes): leva a janela principal até ele.
    const { data, error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: framed } });
    if (error) throw error;
    if (framed && data.url) window.top!.location.href = data.url;
    return;
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') throw new Error('cancelled');

  const callback = new URL(result.url);
  const errorDescription = callback.searchParams.get('error_description');
  if (errorDescription) throw new Error(errorDescription);
  const code = callback.searchParams.get('code');
  if (!code) throw new Error('Não recebemos a confirmação do login. Tente novamente.');
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) throw exchangeError;
}

/** Envia um código de 6 dígitos por e-mail (cria a conta se ainda não existir). */
export async function sendEmailCode(email: string) {
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  if (error) throw error;
}

export async function verifyEmailCode(email: string, token: string) {
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw error;
}

/** Cadastro próprio com nome, e-mail e senha. Devolve true se for preciso confirmar o e-mail. */
export async function signUpWithPassword(name: string, email: string, password: string) {
  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name } } });
  if (error) throw error;
  return !data.session;
}

export async function signInWithPassword(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function sendPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
  if (error) throw error;
}

export async function signOut() {
  await cancelAllReminders().catch(() => undefined);
  await supabase.auth.signOut();
}

/** Exclui a conta e todos os dados (exigido pela App Store e pelo Google Play). */
export async function deleteAccount() {
  const { error } = await supabase.rpc('delete_account');
  if (error) throw error;
  await signOut();
}
