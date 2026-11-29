import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { cancelHabitSnooze, reconcileHabitReminders, snoozeHabitReminder } from '@/lib/habitNotifications';
import { toggleLog, type Habit, type HabitInput, type HabitLog } from '@/lib/habits';
import { reportError, track } from '@/lib/monitoring';
import { uuid } from '@/lib/uuid';
import { useAuth } from './AuthProvider';
import { useData } from './DataProvider';

interface HabitsStore {
  habits: Habit[];
  log: HabitLog;
}

interface HabitsApi extends HabitsStore {
  /** Já carregou do aparelho (antes disso, nenhuma ação grava nada). */
  ready: boolean;
  today: string;
  addHabit: (input: HabitInput) => Promise<void>;
  updateHabit: (id: string, input: HabitInput) => Promise<void>;
  deleteHabit: (id: string) => Promise<void>;
  /** Marca/desmarca o hábito em um dia (padrão: hoje). */
  toggleDone: (id: string, day?: string) => void;
  /** Marca como feito hoje (botão "Feito" da notificação). */
  markDone: (id: string) => void;
  /** Lembra de novo em 15 minutos (botão "Adiar" da notificação). */
  snooze: (id: string) => void;
}

const empty: HabitsStore = { habits: [], log: {} };
const noop = async () => undefined;
const HabitsContext = createContext<HabitsApi>({ ...empty, ready: false, today: '', addHabit: noop, updateHabit: noop, deleteHabit: noop, toggleDone: () => undefined, markDone: () => undefined, snooze: () => undefined });
const storageKey = (userId: string) => `foca:habits:${userId}`;

/** Rotina diária (hábitos com horário). Fica só neste aparelho; cada pessoa tem a sua. */
export function HabitsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { today } = useData();
  const [store, setStore] = useState<HabitsStore>(empty);
  const [ready, setReady] = useState(false);
  const storeRef = useRef(store);
  useEffect(() => { storeRef.current = store; }, [store]);

  // 1) Carrega do aparelho ao entrar na conta.
  useEffect(() => {
    let cancelled = false;
    // Zera o estado ao trocar de conta antes de carregar a nova.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset intencional na troca de conta
    setReady(false);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- idem
    setStore(empty);
    if (!user) return;
    AsyncStorage.getItem(storageKey(user.id))
      .then((raw) => {
        if (cancelled || !raw) return;
        const parsed = JSON.parse(raw) as Partial<HabitsStore>;
        setStore({ habits: Array.isArray(parsed.habits) ? parsed.habits : [], log: parsed.log && typeof parsed.log === 'object' ? parsed.log : {} });
      })
      .catch((err) => reportError(err, { where: 'habits-load' }))
      .finally(() => { if (!cancelled) setReady(true); });
    return () => { cancelled = true; };
  }, [user]);

  // 2) Toda mudança vai para o aparelho e ajusta os lembretes (com pequeno atraso para agrupar mudanças).
  const patch = useCallback((fn: (s: HabitsStore) => HabitsStore) => {
    if (!user) return;
    const next = fn(storeRef.current);
    storeRef.current = next;
    setStore(next);
    AsyncStorage.setItem(storageKey(user.id), JSON.stringify(next)).catch((err) => reportError(err, { where: 'habits-save' }));
  }, [user]);

  useEffect(() => {
    if (!user || !ready) return;
    const timer = setTimeout(() => {
      reconcileHabitReminders(store).catch((err) => reportError(err, { where: 'habit-reminders' }));
    }, 800);
    return () => clearTimeout(timer);
  }, [user, ready, store, today]); // `today` muda ao voltar para o app e à meia-noite: reagenda os próximos dias

  const addHabit = useCallback(async (input: HabitInput) => {
    const stamp = new Date().toISOString();
    patch((s) => ({ ...s, habits: [...s.habits, { ...input, title: input.title.trim(), id: uuid(), created_at: stamp, updated_at: stamp }] }));
    track('habit_created', { remind: input.remind, days: input.days.length });
  }, [patch]);

  const updateHabit = useCallback(async (id: string, input: HabitInput) => {
    const stamp = new Date().toISOString();
    patch((s) => ({ ...s, habits: s.habits.map((h) => (h.id === id ? { ...h, ...input, title: input.title.trim(), updated_at: stamp } : h)) }));
  }, [patch]);

  const deleteHabit = useCallback(async (id: string) => {
    patch((s) => {
      const log = { ...s.log };
      delete log[id];
      return { habits: s.habits.filter((h) => h.id !== id), log };
    });
    void cancelHabitSnooze(id);
  }, [patch]);

  const setDone = useCallback((id: string, day: string, done?: boolean) => {
    patch((s) => ({ ...s, log: toggleLog(s.log, id, day, done) }));
    void cancelHabitSnooze(id);
  }, [patch]);

  const toggleDone = useCallback((id: string, day?: string) => {
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => undefined);
    setDone(id, day ?? today);
  }, [setDone, today]);

  const markDone = useCallback((id: string) => {
    if (!storeRef.current.habits.some((h) => h.id === id)) return;
    setDone(id, today, true);
    track('habit_done_from_notification');
  }, [setDone, today]);

  const snooze = useCallback((id: string) => {
    const habit = storeRef.current.habits.find((h) => h.id === id);
    if (habit) void snoozeHabitReminder(habit);
  }, []);

  const value = useMemo<HabitsApi>(() => ({ ...store, ready, today, addHabit, updateHabit, deleteHabit, toggleDone, markDone, snooze }),
    [store, ready, today, addHabit, updateHabit, deleteHabit, toggleDone, markDone, snooze]);

  return <HabitsContext.Provider value={value}>{children}</HabitsContext.Provider>;
}

export function useHabits() {
  return useContext(HabitsContext);
}
