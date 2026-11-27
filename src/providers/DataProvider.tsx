import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { daysUntil, todayISO } from '@/lib/dates';
import { cancelReminders, scheduleReminders } from '@/lib/notifications';
import { supabase } from '@/lib/supabase';
import type { FocusSession, Task, TaskInput } from '@/lib/types';
import { useAuth } from './AuthProvider';

interface DataState {
  tasks: Task[];
  sessions: FocusSession[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  addTask: (input: TaskInput) => Promise<Task>;
  updateTask: (id: string, changes: Partial<TaskInput>) => Promise<void>;
  toggleTask: (id: string) => Promise<void>;
  deleteTask: (id: string) => Promise<Task | undefined>;
  restoreTask: (task: Task) => Promise<void>;
  logFocus: (minutes: number, taskId: string | null) => Promise<void>;
  stats: {
    overdue: Task[];
    today: Task[];
    upcoming: Task[];
    pendingCount: number;
    doneThisWeek: number;
    focusToday: number;
    focusWeek: number;
    streak: number;
  };
}

const DataContext = createContext<DataState | null>(null);
const cacheKey = (userId: string) => `studyflow:cache:${userId}`;

function sortTasks(list: Task[]) {
  return [...list].sort((a, b) => a.due_date.localeCompare(b.due_date) || a.created_at.localeCompare(b.created_at));
}

/** Recria o estado do zero sempre que o usuário muda (entrar/sair/trocar de conta). */
export function DataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  return <DataStore key={user?.id ?? 'anon'}>{children}</DataStore>;
}

function DataStore({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Abre instantâneo com os dados em cache e depois sincroniza com o servidor.
  useEffect(() => {
    if (!user) return;
    AsyncStorage.getItem(cacheKey(user.id)).then((raw) => {
      if (!raw) return;
      try {
        const cached = JSON.parse(raw) as { tasks: Task[]; sessions: FocusSession[] };
        setTasks(cached.tasks);
        setSessions(cached.sessions);
        setLoading(false);
      } catch { /* cache corrompido: ignora */ }
    });
  }, [user]);

  useEffect(() => {
    if (user) AsyncStorage.setItem(cacheKey(user.id), JSON.stringify({ tasks, sessions })).catch(() => undefined);
  }, [user, tasks, sessions]);

  const refresh = useCallback(async () => {
    if (!user) return;
    const since = new Date(Date.now() - 60 * 86_400_000).toISOString();
    const [tasksResult, sessionsResult] = await Promise.all([
      supabase.from('tasks').select('*').order('due_date', { ascending: true }),
      supabase.from('focus_sessions').select('*').gte('started_at', since).order('started_at', { ascending: false }),
    ]);
    if (tasksResult.error || sessionsResult.error) {
      setError('Sem conexão. Mostrando seus dados salvos no aparelho.');
    } else {
      setError(null);
      setTasks(sortTasks(tasksResult.data as Task[]));
      setSessions(sessionsResult.data as FocusSession[]);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    // Busca inicial. Os setState de refresh só rodam depois do `await` da rede, então não há renderização em cascata.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (user) void refresh();
  }, [user, refresh]);

  const addTask = useCallback(async (input: TaskInput) => {
    const { data, error: insertError } = await supabase.from('tasks').insert(input).select().single();
    if (insertError) throw insertError;
    const task = data as Task;
    setTasks((current) => sortTasks([...current, task]));
    scheduleReminders(task).catch(() => undefined);
    return task;
  }, []);

  const updateTask = useCallback(async (id: string, changes: Partial<TaskInput>) => {
    let previous: Task | undefined;
    setTasks((current) => sortTasks(current.map((task) => {
      if (task.id !== id) return task;
      previous = task;
      return { ...task, ...changes };
    })));
    const { data, error: updateError } = await supabase.from('tasks').update(changes).eq('id', id).select().single();
    if (updateError) {
      if (previous) setTasks((current) => sortTasks(current.map((task) => (task.id === id ? previous! : task))));
      throw updateError;
    }
    scheduleReminders(data as Task).catch(() => undefined);
  }, []);

  const toggleTask = useCallback(async (id: string) => {
    const task = tasks.find((item) => item.id === id);
    if (!task) return;
    const done = !task.done;
    const done_at = done ? new Date().toISOString() : null;
    setTasks((current) => current.map((item) => (item.id === id ? { ...item, done, done_at } : item)));
    const { error: toggleError } = await supabase.from('tasks').update({ done, done_at }).eq('id', id);
    if (toggleError) {
      setTasks((current) => current.map((item) => (item.id === id ? task : item)));
      throw toggleError;
    }
    if (done) cancelReminders(id).catch(() => undefined);
    else scheduleReminders({ ...task, done, done_at }).catch(() => undefined);
  }, [tasks]);

  const deleteTask = useCallback(async (id: string) => {
    const task = tasks.find((item) => item.id === id);
    setTasks((current) => current.filter((item) => item.id !== id));
    const { error: deleteError } = await supabase.from('tasks').delete().eq('id', id);
    if (deleteError) {
      if (task) setTasks((current) => sortTasks([...current, task]));
      throw deleteError;
    }
    cancelReminders(id).catch(() => undefined);
    return task;
  }, [tasks]);

  const restoreTask = useCallback(async (task: Task) => {
    const { data, error: restoreError } = await supabase.from('tasks').insert(task).select().single();
    if (restoreError) throw restoreError;
    setTasks((current) => sortTasks([...current, data as Task]));
    scheduleReminders(data as Task).catch(() => undefined);
  }, []);

  const logFocus = useCallback(async (minutes: number, taskId: string | null) => {
    const { data, error: focusError } = await supabase
      .from('focus_sessions')
      .insert({ minutes, task_id: taskId, started_at: new Date(Date.now() - minutes * 60_000).toISOString() })
      .select()
      .single();
    if (focusError) throw focusError;
    setSessions((current) => [data as FocusSession, ...current]);
  }, []);

  const stats = useMemo(() => {
    const pending = tasks.filter((task) => !task.done);
    const overdue = pending.filter((task) => daysUntil(task.due_date) < 0);
    const today = pending.filter((task) => daysUntil(task.due_date) === 0);
    const upcoming = pending.filter((task) => {
      const days = daysUntil(task.due_date);
      return days >= 1 && days <= 7;
    });
    const weekStart = todayISO(-6);
    const doneThisWeek = tasks.filter((task) => task.done && task.done_at && task.done_at.slice(0, 10) >= weekStart).length;

    const minutesByDay = new Map<string, number>();
    sessions.forEach((session) => {
      const local = new Date(session.started_at);
      const key = `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, '0')}-${String(local.getDate()).padStart(2, '0')}`;
      minutesByDay.set(key, (minutesByDay.get(key) ?? 0) + session.minutes);
    });
    const focusToday = minutesByDay.get(todayISO()) ?? 0;
    let focusWeek = 0;
    for (let offset = 0; offset < 7; offset++) focusWeek += minutesByDay.get(todayISO(-offset)) ?? 0;

    // Sequência: dias seguidos com pelo menos uma sessão de foco (hoje conta se já houver).
    let streak = 0;
    for (let offset = focusToday > 0 ? 0 : 1; offset < 365; offset++) {
      if ((minutesByDay.get(todayISO(-offset)) ?? 0) > 0) streak++;
      else break;
    }

    return { overdue, today, upcoming, pendingCount: pending.length, doneThisWeek, focusToday, focusWeek, streak };
  }, [tasks, sessions]);

  const value = useMemo(
    () => ({ tasks, sessions, loading, error, refresh, addTask, updateTask, toggleTask, deleteTask, restoreTask, logFocus, stats }),
    [tasks, sessions, loading, error, refresh, addTask, updateTask, toggleTask, deleteTask, restoreTask, logFocus, stats]
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const context = useContext(DataContext);
  if (!context) throw new Error('useData precisa estar dentro de <DataProvider>.');
  return context;
}
