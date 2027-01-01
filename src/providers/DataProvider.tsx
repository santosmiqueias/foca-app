import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { reportError, setMonitoringUser, track } from '@/lib/monitoring';
import { cancelAllReminders, reconcileReminders } from '@/lib/notifications';
import { computeStats, isoDay, planStudyBlocks, shiftDay, type TodayStats } from '@/lib/stats';
import { supabase } from '@/lib/supabase';
import { enqueue, isNetworkError, latestUpdate, mergeRemote, type NewOutboxOp, type OutboxOp } from '@/lib/sync';
import type { FocusSession, Group, GroupKind, GroupRole, GroupTask, StudyBlock, Subject, Task, TaskInput } from '@/lib/types';
import { uuid } from '@/lib/uuid';
import { useAuth } from './AuthProvider';
import { useSettings } from './SettingsProvider';

interface Snapshot {
  tasks: Task[];
  sessions: FocusSession[];
  subjects: Subject[];
  blocks: StudyBlock[];
  groups: Group[];
  groupTasks: GroupTask[];
  groupDone: string[]; // ids de prazos de turma que EU concluí
  outbox: OutboxOp[];
  lastSync: Partial<Record<'tasks' | 'subjects' | 'study_blocks' | 'focus_sessions', string | null>>;
}

const empty: Snapshot = { tasks: [], sessions: [], subjects: [], blocks: [], groups: [], groupTasks: [], groupDone: [], outbox: [], lastSync: {} };
const cacheKey = (userId: string) => `foca:store:v2:${userId}`;
const MAX_ATTEMPTS = 6;

/** Paleta de matérias: tons distinguíveis nos dois temas (a cor sempre vem com o nome). */
export const subjectColors = ['#2563EB', '#0D9488', '#B45309', '#DC2626', '#7C3AED', '#DB2777', '#15803D', '#52525B'];

interface DataState {
  tasks: Task[];
  sessions: FocusSession[];
  subjects: Subject[];
  blocks: StudyBlock[];
  groups: Group[];
  loading: boolean;
  syncing: boolean;
  pendingCount: number;
  error: string | null;
  today: string;
  stats: TodayStats;
  refresh: () => Promise<void>;
  addTask: (input: TaskInput, options?: { groupId?: string }) => Promise<Task>;
  updateTask: (id: string, changes: Partial<TaskInput> & { pinned_on?: string | null }) => Promise<void>;
  /** Alterna concluída/pendente; com `done`, define o valor exato (usado no Desfazer). */
  toggleTask: (id: string, done?: boolean) => Promise<void>;
  deleteTask: (id: string) => Promise<Task | undefined>;
  restoreTask: (task: Task) => Promise<void>;
  bulk: (ids: string[], action: 'complete' | 'postpone' | 'delete') => Promise<Task[]>;
  pinForToday: (ids: string[]) => Promise<void>;
  logFocus: (minutes: number, taskId: string | null) => Promise<void>;
  addSubject: (name: string, color?: string) => Promise<Subject>;
  updateSubject: (id: string, changes: Partial<Pick<Subject, 'name' | 'color'>>) => Promise<void>;
  deleteSubject: (id: string) => Promise<void>;
  createPlan: (taskId: string) => Promise<StudyBlock[]>;
  removePlan: (taskId: string) => Promise<void>;
  toggleBlock: (id: string) => Promise<void>;
  createGroup: (name: string, kind?: GroupKind) => Promise<Group>;
  joinGroup: (code: string) => Promise<Group>;
  leaveGroup: (groupId: string) => Promise<void>;
}

const DataContext = createContext<DataState | null>(null);

function sortTasks(list: Task[]) {
  return [...list].sort((a, b) => a.due_date.localeCompare(b.due_date) || (a.due_time ?? '99').localeCompare(b.due_time ?? '99') || a.created_at.localeCompare(b.created_at));
}

/** Postgres devolve "14:30:00"; o app usa "14:30". */
function normalizeTask<T extends { due_time?: string | null }>(row: T): T {
  return { ...row, due_time: row.due_time ? row.due_time.slice(0, 5) : null };
}

/** Recria o estado do zero sempre que o usuário muda (entrar/sair/trocar de conta). */
export function DataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  return <DataStore key={user?.id ?? 'anon'}>{children}</DataStore>;
}

function DataStore({ children }: { children: ReactNode }) {
  const { user, displayName } = useAuth();
  const { settings } = useSettings();
  const [store, setStore] = useState<Snapshot>(empty);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [today, setToday] = useState(() => isoDay(new Date()));
  const storeRef = useRef(store);
  const flushing = useRef(false);
  const [hydrated, setHydrated] = useState(false);

  const patchStore = useCallback((fn: (current: Snapshot) => Snapshot) => {
    setStore((current) => {
      const next = fn(current);
      storeRef.current = next;
      return next;
    });
  }, []);

  // A referência acompanha o estado (patchStore já a atualiza na hora; isto cobre qualquer outro caminho).
  useEffect(() => { storeRef.current = store; }, [store]);

  // 1) Abre na hora com o que está salvo no aparelho.
  useEffect(() => {
    if (!user) return;
    setMonitoringUser(user.id);
    track('app_opened');
    AsyncStorage.getItem(cacheKey(user.id)).then((raw) => {
      if (raw) {
        try {
          const cached = { ...empty, ...(JSON.parse(raw) as Partial<Snapshot>) };
          patchStore(() => cached);
          setLoading(false);
        } catch { /* cache corrompido: ignora */ }
      }
      setHydrated(true);
    });
    return () => setMonitoringUser(null);
  }, [user, patchStore]);

  // 2) Salva cada mudança no aparelho.
  useEffect(() => {
    if (user && hydrated) AsyncStorage.setItem(cacheKey(user.id), JSON.stringify(store)).catch(() => undefined);
  }, [user, hydrated, store]);

  // 3) Envia a fila de mudanças para o Supabase.
  const flush = useCallback(async () => {
    if (flushing.current || !user) return;
    flushing.current = true;
    // Processa uma cópia da fila; o que entrar durante o envio é tratado na próxima rodada (efeito abaixo).
    const queue = [...storeRef.current.outbox];
    try {
      for (const op of queue) {
        try {
          let result: { error: { message: string; code?: string } | null };
          if (op.table === 'group_task_done') {
            result = op.type === 'remove'
              ? await supabase.from('group_task_done').delete().eq('group_task_id', op.id).eq('user_id', user.id)
              : await supabase.from('group_task_done').upsert({ group_task_id: op.id, user_id: user.id }, { onConflict: 'group_task_id,user_id' });
          } else if (op.type === 'upsert') {
            result = await supabase.from(op.table).upsert(op.row);
          } else if (op.type === 'patch') {
            result = await supabase.from(op.table).update(op.changes).eq('id', op.id);
          } else {
            const soft = op.table !== 'focus_sessions';
            result = soft
              ? await supabase.from(op.table).update({ deleted_at: new Date().toISOString() }).eq('id', op.id)
              : await supabase.from(op.table).delete().eq('id', op.id);
          }
          if (result.error) throw result.error;
          patchStore((s) => ({ ...s, outbox: s.outbox.filter((item) => item.opId !== op.opId) }));
        } catch (err) {
          if (isNetworkError(err)) break; // sem rede: tenta de novo depois, mantendo a ordem
          const attempts = op.attempts + 1;
          reportError(err, { where: 'flush', table: op.table, type: op.type, attempts });
          patchStore((s) => ({
            ...s,
            outbox: attempts >= MAX_ATTEMPTS ? s.outbox.filter((item) => item.opId !== op.opId) : s.outbox.map((item) => (item.opId === op.opId ? { ...item, attempts } : item)),
          }));
          if (attempts < MAX_ATTEMPTS) break;
        }
      }
    } finally {
      flushing.current = false;
    }
  }, [user, patchStore]);

  const push = useCallback((op: NewOutboxOp) => {
    patchStore((s) => ({ ...s, outbox: enqueue(s.outbox, { ...op, opId: uuid(), attempts: 0 } as OutboxOp) }));
  }, [patchStore]);

  // Sempre que a fila muda (nova operação ou envio concluído), tenta enviar o que falta.
  useEffect(() => {
    if (hydrated && store.outbox.length) void flush();
  }, [hydrated, store.outbox, flush]);

  // 4) Baixa do servidor só o que mudou desde a última vez.
  const refresh = useCallback(async () => {
    if (!user) return;
    setSyncing(true);
    await flush();
    try {
      const s = storeRef.current;
      const since90 = shiftDay(isoDay(new Date()), -90);
      const sessionsSince = s.lastSync.focus_sessions ?? new Date(Date.now() - 60 * 86_400_000).toISOString();

      const taskQuery = s.lastSync.tasks
        ? supabase.from('tasks').select('*').gt('updated_at', s.lastSync.tasks)
        : supabase.from('tasks').select('*').is('deleted_at', null).or(`done.eq.false,due_date.gte.${since90}`);
      const subjectQuery = s.lastSync.subjects
        ? supabase.from('subjects').select('*').gt('updated_at', s.lastSync.subjects)
        : supabase.from('subjects').select('*').is('deleted_at', null);
      const blockQuery = s.lastSync.study_blocks
        ? supabase.from('study_blocks').select('*').gt('updated_at', s.lastSync.study_blocks)
        : supabase.from('study_blocks').select('*').is('deleted_at', null).gte('day', since90);

      const [tasksRes, subjectsRes, blocksRes, sessionsRes, groupsRes, doneRes, rolesRes] = await Promise.all([
        taskQuery,
        subjectQuery,
        blockQuery,
        supabase.from('focus_sessions').select('*').gt('started_at', sessionsSince).order('started_at', { ascending: false }),
        supabase.from('groups').select('*'),
        supabase.from('group_task_done').select('group_task_id'),
        supabase.from('group_members').select('group_id, role').eq('user_id', user.id),
      ]);
      const firstError = [tasksRes, subjectsRes, blocksRes, sessionsRes, groupsRes, doneRes, rolesRes].find((r) => r.error)?.error;
      if (firstError) throw firstError;

      // Papel do usuário em cada turma (professor, aluno...), usado para esconder o que ele não pode fazer.
      const myRoles = new Map((rolesRes.data as { group_id: string; role: GroupRole }[]).map((m) => [m.group_id, m.role]));
      const groups = ((groupsRes.data ?? []) as Group[]).map((g) => ({ ...g, my_role: myRoles.get(g.id) }));
      let groupTasks: GroupTask[] = [];
      if (groups.length) {
        const gt = await supabase.from('group_tasks').select('*').in('group_id', groups.map((g) => g.id)).is('deleted_at', null).gte('due_date', shiftDay(isoDay(new Date()), -30));
        if (gt.error) throw gt.error;
        groupTasks = (gt.data as GroupTask[]).map(normalizeTask);
      }

      const remoteTasks = (tasksRes.data as Task[]).map(normalizeTask);
      patchStore((cur) => {
        const sessions = [...(sessionsRes.data as FocusSession[]), ...cur.sessions];
        const uniqueSessions = Array.from(new Map(sessions.map((x) => [x.id, x])).values())
          .filter((x) => x.started_at >= new Date(Date.now() - 90 * 86_400_000).toISOString());
        const pendingDone = cur.outbox.filter((op) => op.table === 'group_task_done');
        let groupDone = (doneRes.data as { group_task_id: string }[]).map((d) => d.group_task_id);
        for (const op of pendingDone) groupDone = op.type === 'remove' ? groupDone.filter((id) => id !== op.id) : [...groupDone, op.id];
        return {
          ...cur,
          tasks: mergeRemote(cur.tasks, remoteTasks, cur.outbox, 'tasks'),
          subjects: mergeRemote(cur.subjects, subjectsRes.data as Subject[], cur.outbox, 'subjects'),
          blocks: mergeRemote(cur.blocks, blocksRes.data as StudyBlock[], cur.outbox, 'study_blocks'),
          sessions: uniqueSessions,
          groups,
          groupTasks,
          groupDone: Array.from(new Set(groupDone)),
          lastSync: {
            tasks: latestUpdate(remoteTasks, cur.lastSync.tasks ?? null),
            subjects: latestUpdate(subjectsRes.data as Subject[], cur.lastSync.subjects ?? null),
            study_blocks: latestUpdate(blocksRes.data as StudyBlock[], cur.lastSync.study_blocks ?? null),
            focus_sessions: uniqueSessions.reduce<string | null>((max, x) => (!max || x.started_at > max ? x.started_at : max), cur.lastSync.focus_sessions ?? null),
          },
        };
      });
      setError(null);
    } catch (err) {
      if (!isNetworkError(err)) reportError(err, { where: 'refresh' });
      setError('Sem conexão. Suas mudanças ficam salvas no aparelho e sincronizam quando a internet voltar.');
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  }, [user, flush, patchStore]);

  // 5) Sincroniza ao abrir, ao voltar para o app, quando a rede volta (web) e a cada minuto com fila pendente.
  useEffect(() => {
    if (!user || !hydrated) return; // só sincroniza depois de carregar o cache, para não sobrescrever dados novos
    // eslint-disable-next-line react-hooks/set-state-in-effect -- os setState de refresh só rodam depois do await da rede
    void refresh();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setToday(isoDay(new Date()));
        void refresh();
      }
    });
    const onOnline = () => void refresh();
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.addEventListener('online', onOnline);
    const retry = setInterval(() => { if (storeRef.current.outbox.length) void flush(); }, 60_000);
    return () => {
      sub.remove();
      clearInterval(retry);
      if (Platform.OS === 'web' && typeof window !== 'undefined') window.removeEventListener('online', onOnline);
    };
  }, [user, hydrated, refresh, flush]);

  // 6) Vira o dia à meia-noite mesmo com o app aberto.
  useEffect(() => {
    const now = new Date();
    const msToMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5).getTime() - now.getTime();
    const timer = setTimeout(() => setToday(isoDay(new Date())), msToMidnight);
    return () => clearTimeout(timer);
  }, [today]);

  // Tarefas próprias + prazos das turmas (como tarefas, com conclusão individual).
  const tasks = useMemo(() => {
    const groupName = new Map(store.groups.map((g) => [g.id, g.name]));
    const done = new Set(store.groupDone);
    const shared: Task[] = store.groupTasks.map((gt) => ({
      ...gt,
      user_id: gt.created_by ?? '',
      remind: true,
      done: done.has(gt.id),
      done_at: done.has(gt.id) ? gt.updated_at : null,
      pinned_on: null,
      source: 'group',
      group_name: groupName.get(gt.group_id),
    }));
    return sortTasks([...store.tasks.map((t) => ({ ...t, source: 'own' as const })), ...shared]);
  }, [store.tasks, store.groupTasks, store.groups, store.groupDone]);

  const stats = useMemo(() => computeStats(tasks, store.sessions, store.blocks, today), [tasks, store.sessions, store.blocks, today]);

  // As ações leem sempre a lista mais recente (um Desfazer criado antes não pode usar um estado antigo).
  const tasksRef = useRef(tasks);
  useEffect(() => { tasksRef.current = tasks; }, [tasks]);
  const currentTask = (id: string) => tasksRef.current.find((t) => t.id === id);

  // 7) Lembretes: reconcilia sempre que tarefas, blocos ou preferências mudam.
  useEffect(() => {
    if (!user || loading) return;
    const timer = setTimeout(() => {
      reconcileReminders({ tasks, blocks: store.blocks, settings, name: displayName.split(' ')[0] }).catch((err) => reportError(err, { where: 'reminders' }));
    }, 800);
    return () => clearTimeout(timer);
  }, [user, loading, tasks, store.blocks, settings, displayName]);

  const now = () => new Date().toISOString();

  const addTask = useCallback(async (input: TaskInput, options?: { groupId?: string }) => {
    if (!user) throw new Error('not authenticated');
    const stamp = now();
    if (options?.groupId) {
      const { data, error: err } = await supabase.from('group_tasks').insert({
        group_id: options.groupId, title: input.title, kind: input.kind, subject: input.subject, due_date: input.due_date,
        due_time: input.due_time ?? null, notes: input.notes, created_by: user.id,
      }).select().single();
      if (err) throw err;
      patchStore((s) => ({ ...s, groupTasks: [...s.groupTasks, normalizeTask(data as GroupTask)] }));
      track('task_created', { kind: input.kind, shared: true });
      const g = storeRef.current.groups.find((x) => x.id === options.groupId);
      return { ...(data as GroupTask), user_id: user.id, remind: true, done: false, done_at: null, pinned_on: null, source: 'group', group_name: g?.name } as Task;
    }
    const task: Task = {
      id: uuid(), user_id: user.id, title: input.title, kind: input.kind, subject: input.subject, due_date: input.due_date,
      due_time: input.due_time ?? null, remind: input.remind, notes: input.notes, done: false, done_at: null, pinned_on: null,
      created_at: stamp, updated_at: stamp, deleted_at: null,
    };
    patchStore((s) => ({ ...s, tasks: [...s.tasks, task] }));
    const { id, user_id, title, kind, subject, due_date, due_time, remind, notes, created_at } = task;
    push({ table: 'tasks', type: 'upsert', id, row: { id, user_id, title, kind, subject, due_date, due_time, remind, notes, created_at } });
    return task;
  }, [user, patchStore, push]);

  const updateTask = useCallback(async (id: string, changes: Partial<TaskInput> & { pinned_on?: string | null }) => {
    const current = currentTask(id);
    if (current?.source === 'group') {
      const { pinned_on: _ignored, remind: _r, ...groupChanges } = changes;
      void _ignored; void _r;
      const { error: err } = await supabase.from('group_tasks').update(groupChanges).eq('id', id);
      if (err) throw err;
      patchStore((s) => ({ ...s, groupTasks: s.groupTasks.map((gt) => (gt.id === id ? { ...gt, ...groupChanges } : gt)) }));
      return;
    }
    patchStore((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...changes, updated_at: now() } : t)) }));
    push({ table: 'tasks', type: 'patch', id, changes });
  }, [patchStore, push]);

  const toggleTask = useCallback(async (id: string, forced?: boolean) => {
    const task = currentTask(id);
    if (!task) return;
    if (forced !== undefined && forced === task.done) return;
    if (task.source === 'group') {
      const done = forced ?? !task.done;
      patchStore((s) => ({ ...s, groupDone: done ? [...s.groupDone, id] : s.groupDone.filter((x) => x !== id) }));
      push(done ? { table: 'group_task_done', type: 'upsert', id, row: {} } : { table: 'group_task_done', type: 'remove', id });
      if (done) track('task_completed', { kind: task.kind, shared: true });
      return;
    }
    const done = forced ?? !task.done;
    const done_at = done ? now() : null;
    patchStore((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, done, done_at, updated_at: now() } : t)) }));
    push({ table: 'tasks', type: 'patch', id, changes: { done, done_at } });
    if (done) track('task_completed', { kind: task.kind, late: task.due_date < isoDay(new Date()) });
  }, [patchStore, push]);

  const deleteTask = useCallback(async (id: string) => {
    const task = currentTask(id);
    if (!task) return undefined;
    if (task.source === 'group') {
      const { error: err } = await supabase.from('group_tasks').update({ deleted_at: now() }).eq('id', id);
      if (err) throw err;
      patchStore((s) => ({ ...s, groupTasks: s.groupTasks.filter((gt) => gt.id !== id) }));
      return task;
    }
    patchStore((s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== id), blocks: s.blocks.filter((b) => b.task_id !== id) }));
    push({ table: 'tasks', type: 'remove', id });
    track('task_deleted', { kind: task.kind });
    return task;
  }, [patchStore, push]);

  const restoreTask = useCallback(async (task: Task) => {
    if (task.source === 'group') {
      const { error: err } = await supabase.from('group_tasks').update({ deleted_at: null }).eq('id', task.id);
      if (err) throw err;
      void refresh();
      return;
    }
    const restored = { ...task, deleted_at: null, updated_at: now() };
    patchStore((s) => ({ ...s, tasks: [...s.tasks.filter((t) => t.id !== task.id), restored] }));
    push({ table: 'tasks', type: 'patch', id: task.id, changes: { deleted_at: null } });
  }, [patchStore, push, refresh]);

  const bulk = useCallback(async (ids: string[], action: 'complete' | 'postpone' | 'delete') => {
    const affected = ids.map((id) => currentTask(id)).filter(Boolean) as Task[];
    for (const task of affected) {
      if (action === 'complete' && !task.done) await toggleTask(task.id);
      if (action === 'postpone') await updateTask(task.id, { due_date: shiftDay(isoDay(new Date()), 1) });
      if (action === 'delete' && (task.source !== 'group' || task.created_by === user?.id)) await deleteTask(task.id);
    }
    return affected;
  }, [toggleTask, updateTask, deleteTask, user]);

  const pinForToday = useCallback(async (ids: string[]) => {
    const day = isoDay(new Date());
    const own = storeRef.current.tasks;
    for (const task of own) {
      const shouldPin = ids.includes(task.id);
      if (shouldPin && task.pinned_on !== day) await updateTask(task.id, { pinned_on: day });
      if (!shouldPin && task.pinned_on === day) await updateTask(task.id, { pinned_on: null });
    }
    track('ritual_done', { count: ids.length });
  }, [updateTask]);

  const logFocus = useCallback(async (minutes: number, taskId: string | null) => {
    if (!user) return;
    const session: FocusSession = { id: uuid(), user_id: user.id, task_id: taskId && !tasks.find((t) => t.id === taskId && t.source === 'group') ? taskId : null, minutes, started_at: new Date(Date.now() - minutes * 60_000).toISOString() };
    patchStore((s) => ({ ...s, sessions: [session, ...s.sessions] }));
    push({ table: 'focus_sessions', type: 'upsert', id: session.id, row: { ...session } });
    track('focus_completed', { minutes, with_task: !!taskId });
  }, [user, tasks, patchStore, push]);

  const addSubject = useCallback(async (name: string, color?: string) => {
    if (!user) throw new Error('not authenticated');
    const clean = name.trim();
    const existing = storeRef.current.subjects.find((s) => s.name.toLowerCase() === clean.toLowerCase());
    if (existing) return existing;
    const stamp = now();
    const subject: Subject = { id: uuid(), user_id: user.id, name: clean, color: color ?? subjectColors[storeRef.current.subjects.length % subjectColors.length], created_at: stamp, updated_at: stamp, deleted_at: null };
    patchStore((s) => ({ ...s, subjects: [...s.subjects, subject] }));
    push({ table: 'subjects', type: 'upsert', id: subject.id, row: { id: subject.id, user_id: subject.user_id, name: subject.name, color: subject.color } });
    return subject;
  }, [user, patchStore, push]);

  const updateSubject = useCallback(async (id: string, changes: Partial<Pick<Subject, 'name' | 'color'>>) => {
    patchStore((s) => ({ ...s, subjects: s.subjects.map((x) => (x.id === id ? { ...x, ...changes, updated_at: now() } : x)) }));
    push({ table: 'subjects', type: 'patch', id, changes });
  }, [patchStore, push]);

  const deleteSubject = useCallback(async (id: string) => {
    patchStore((s) => ({ ...s, subjects: s.subjects.filter((x) => x.id !== id) }));
    push({ table: 'subjects', type: 'remove', id });
  }, [patchStore, push]);

  const createPlan = useCallback(async (taskId: string) => {
    if (!user) return [];
    const task = storeRef.current.tasks.find((t) => t.id === taskId);
    if (!task) return [];
    const stamp = now();
    const blocks: StudyBlock[] = planStudyBlocks(task.due_date, isoDay(new Date()), settings.focusMinutes).map((b) => ({
      id: uuid(), user_id: user.id, task_id: taskId, day: b.day, minutes: b.minutes, done: false, done_at: null, created_at: stamp, updated_at: stamp, deleted_at: null,
    }));
    patchStore((s) => ({ ...s, blocks: [...s.blocks.filter((b) => b.task_id !== taskId), ...blocks] }));
    for (const b of storeRef.current.blocks.filter((x) => x.task_id === taskId && !blocks.includes(x))) push({ table: 'study_blocks', type: 'remove', id: b.id });
    for (const b of blocks) push({ table: 'study_blocks', type: 'upsert', id: b.id, row: { id: b.id, user_id: b.user_id, task_id: b.task_id, day: b.day, minutes: b.minutes } });
    track('plan_created', { blocks: blocks.length });
    return blocks;
  }, [user, settings.focusMinutes, patchStore, push]);

  const removePlan = useCallback(async (taskId: string) => {
    const toRemove = storeRef.current.blocks.filter((b) => b.task_id === taskId);
    patchStore((s) => ({ ...s, blocks: s.blocks.filter((b) => b.task_id !== taskId) }));
    for (const b of toRemove) push({ table: 'study_blocks', type: 'remove', id: b.id });
  }, [patchStore, push]);

  const toggleBlock = useCallback(async (id: string) => {
    const block = storeRef.current.blocks.find((b) => b.id === id);
    if (!block) return;
    const done = !block.done;
    const done_at = done ? now() : null;
    patchStore((s) => ({ ...s, blocks: s.blocks.map((b) => (b.id === id ? { ...b, done, done_at } : b)) }));
    push({ table: 'study_blocks', type: 'patch', id, changes: { done, done_at } });
  }, [patchStore, push]);

  const createGroup = useCallback(async (name: string, kind: GroupKind = 'colaborativa') => {
    const { data, error: err } = await supabase.rpc('create_group', { group_name: name.trim(), member_name: displayName || null, group_kind: kind });
    if (err) throw err;
    // Quem cria turma de aula é o professor; na colaborativa, o dono.
    const group: Group = { ...(data as Group), my_role: kind === 'aula' ? 'professor' : 'owner' };
    patchStore((s) => ({ ...s, groups: [...s.groups, group] }));
    track('group_created', { kind });
    return group;
  }, [displayName, patchStore]);

  const joinGroup = useCallback(async (code: string) => {
    const { data, error: err } = await supabase.rpc('join_group', { group_code: code.trim(), member_name: displayName || null });
    if (err) throw err;
    const group = data as Group;
    track('group_joined');
    await refresh();
    return group;
  }, [displayName, refresh]);

  const leaveGroup = useCallback(async (groupId: string) => {
    if (!user) return;
    const group = storeRef.current.groups.find((g) => g.id === groupId);
    const { error: err } = group?.owner_id === user.id
      ? await supabase.from('groups').delete().eq('id', groupId)
      : await supabase.from('group_members').delete().eq('group_id', groupId).eq('user_id', user.id);
    if (err) throw err;
    patchStore((s) => ({ ...s, groups: s.groups.filter((g) => g.id !== groupId), groupTasks: s.groupTasks.filter((gt) => gt.group_id !== groupId) }));
  }, [user, patchStore]);

  const value = useMemo<DataState>(() => ({
    tasks, sessions: store.sessions, subjects: store.subjects, blocks: store.blocks, groups: store.groups,
    loading, syncing, pendingCount: store.outbox.length, error, today, stats,
    refresh, addTask, updateTask, toggleTask, deleteTask, restoreTask, bulk, pinForToday, logFocus,
    addSubject, updateSubject, deleteSubject, createPlan, removePlan, toggleBlock, createGroup, joinGroup, leaveGroup,
  }), [tasks, store.sessions, store.subjects, store.blocks, store.groups, store.outbox.length, loading, syncing, error, today, stats,
    refresh, addTask, updateTask, toggleTask, deleteTask, restoreTask, bulk, pinForToday, logFocus,
    addSubject, updateSubject, deleteSubject, createPlan, removePlan, toggleBlock, createGroup, joinGroup, leaveGroup]);

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const context = useContext(DataContext);
  if (!context) throw new Error('useData precisa estar dentro de <DataProvider>.');
  return context;
}

/** Ao sair da conta: cancela lembretes deste aparelho. */
export async function clearLocalData() {
  await cancelAllReminders().catch(() => undefined);
}
