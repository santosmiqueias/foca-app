import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { supabase } from './supabase';

/**
 * Monitoramento leve e gratuito: erros e alguns eventos de uso vão para tabelas do próprio Supabase
 * (error_logs e events), só com usuário logado e sem o conteúdo das tarefas.
 * Consulte pelo painel do Supabase (Table Editor ou SQL).
 */
const appVersion = Constants.expoConfig?.version ?? 'dev';
let userId: string | null = null;

export function setMonitoringUser(id: string | null) {
  userId = id;
}

export type EventName =
  | 'task_created'
  | 'task_completed'
  | 'task_postponed'
  | 'task_deleted'
  | 'focus_completed'
  | 'plan_created'
  | 'ritual_done'
  | 'onboarding_done'
  | 'group_created'
  | 'group_joined'
  | 'reminder_opened'
  | 'habit_created'
  | 'habit_done_from_notification'
  | 'app_opened';

export function track(name: EventName, props: Record<string, string | number | boolean | null> = {}) {
  if (!userId || __DEV__) return;
  supabase.from('events').insert({ user_id: userId, name, props, platform: Platform.OS, app_version: appVersion }).then(() => undefined, () => undefined);
}

export function reportError(error: unknown, context: Record<string, string | number | boolean | null> = {}) {
  const err = error instanceof Error ? error : new Error(String(error));
  if (__DEV__) console.warn('[foca] erro', err.message, context);
  if (!userId) return;
  supabase
    .from('error_logs')
    .insert({ user_id: userId, message: err.message.slice(0, 1000), stack: err.stack?.slice(0, 4000) ?? null, context, platform: Platform.OS, app_version: appVersion })
    .then(() => undefined, () => undefined);
}
