import * as AppleAuthentication from 'expo-apple-authentication';
import { makeRedirectUri } from 'expo-auth-session';
import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { cancelAllReminders } from './notifications';
import { supabase } from './supabase';

WebBrowser.maybeCompleteAuthSession();

/** Endereço para onde o Google/Apple devolvem o usuário. Precisa estar em Auth → URL Configuration no Supabase. */
export const redirectTo = makeRedirectUri({ scheme: 'studyflow', path: 'auth/callback' });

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

/** Login social pelo navegador do sistema (Google em todas as plataformas e Apple no Android). */
async function signInWithOAuth(provider: 'google' | 'apple') {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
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

export function signInWithGoogle() {
  return signInWithOAuth('google');
}

/** No iPhone usa o login nativo da Apple; nas outras plataformas, o fluxo pelo navegador. */
export async function signInWithApple() {
  if (Platform.OS !== 'ios') return signInWithOAuth('apple');

  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hashedNonce,
    });
    if (!credential.identityToken) throw new Error('A Apple não devolveu o token de acesso.');
    const { error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken, nonce: rawNonce });
    if (error) throw error;

    // A Apple só envia o nome no primeiro login: guardamos no perfil.
    const name = credential.fullName ? [credential.fullName.givenName, credential.fullName.familyName].filter(Boolean).join(' ') : '';
    if (name) await supabase.auth.updateUser({ data: { full_name: name } });
  } catch (error) {
    if ((error as { code?: string }).code === 'ERR_REQUEST_CANCELED') throw new Error('cancelled');
    throw error;
  }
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
