import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from './AuthProvider';

export type ThemePreference = 'system' | 'light' | 'dark';

/** Preferências do estudante. Ficam no perfil da conta (user_metadata), então valem em qualquer aparelho. */
export interface Settings {
  reminderHour: number; // horário do aviso de prazos (véspera e dia)
  examLeadDays: number; // antecedência extra para provas (0 = só véspera e dia)
  focusMinutes: number; // duração padrão do Pomodoro
  dailyGoalMinutes: number; // meta diária de foco
  ritualHour: number | null; // ritual "3 coisas para hoje" (null = desligado)
  weeklyReview: boolean; // resumo de domingo
  theme: ThemePreference;
  onboarded: boolean;
  notificationsExplained: boolean;
  revisionPlans: boolean; // sugerir plano de revisão ao criar prova
}

export const defaultSettings: Settings = {
  reminderHour: 9,
  examLeadDays: 3,
  focusMinutes: 25,
  dailyGoalMinutes: 50,
  ritualHour: 8,
  weeklyReview: true,
  theme: 'system',
  onboarded: false,
  notificationsExplained: false,
  revisionPlans: true,
};

interface SettingsApi {
  settings: Settings;
  update: (changes: Partial<Settings>) => Promise<void>;
  updateName: (name: string) => Promise<void>;
}

const SettingsContext = createContext<SettingsApi>({ settings: defaultSettings, update: async () => undefined, updateName: async () => undefined });
const cacheKey = (userId: string) => `foca:settings:${userId}`;

function fromMetadata(meta: Record<string, unknown> | undefined): Partial<Settings> {
  const value = (meta?.foca_settings ?? {}) as Partial<Settings>;
  return typeof value === 'object' && value ? value : {};
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [local, setLocal] = useState<Partial<Settings>>({});

  // Cache local para abrir offline com as preferências certas.
  useEffect(() => {
    if (!user) return;
    AsyncStorage.getItem(cacheKey(user.id)).then((raw) => {
      if (raw) try { setLocal(JSON.parse(raw)); } catch { /* ignora */ }
    });
  }, [user]);

  // Vale a versão mais recente entre a da conta (outro aparelho) e a deste aparelho (inclusive offline).
  const settings = useMemo<Settings>(() => {
    const remote = fromMetadata(user?.user_metadata) as Partial<Settings> & { _ts?: number };
    const mine = local as Partial<Settings> & { _ts?: number };
    const newest = (mine._ts ?? 0) > (remote._ts ?? 0) ? mine : remote;
    return { ...defaultSettings, ...newest };
  }, [user?.user_metadata, local]);

  const update = useCallback(async (changes: Partial<Settings>) => {
    if (!user) return;
    const next = { ...settings, ...changes, _ts: Date.now() };
    setLocal(next);
    await AsyncStorage.setItem(cacheKey(user.id), JSON.stringify(next)).catch(() => undefined);
    // Sem rede, fica no aparelho e é enviado na próxima atualização bem-sucedida.
    await supabase.auth.updateUser({ data: { foca_settings: next } }).catch(() => undefined);
  }, [user, settings]);

  const updateName = useCallback(async (name: string) => {
    const { error } = await supabase.auth.updateUser({ data: { full_name: name.trim() } });
    if (error) throw error;
  }, []);

  return <SettingsContext.Provider value={{ settings, update, updateName }}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  return useContext(SettingsContext);
}
