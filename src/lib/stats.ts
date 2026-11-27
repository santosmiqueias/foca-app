import type { FocusSession, StudyBlock, Task } from './types';

const DAY = 86_400_000;

export function isoDay(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function shiftDay(iso: string, days: number) {
  const [y, m, d] = iso.split('-').map(Number);
  return isoDay(new Date(y, m - 1, d + days));
}

export function diffDays(fromIso: string, toIso: string) {
  const [y1, m1, d1] = fromIso.split('-').map(Number);
  const [y2, m2, d2] = toIso.split('-').map(Number);
  return Math.round((new Date(y2, m2 - 1, d2).getTime() - new Date(y1, m1 - 1, d1).getTime()) / DAY);
}

/** Dia local (AAAA-MM-DD) de um timestamp ISO. */
export function localDay(isoTimestamp: string) {
  return isoDay(new Date(isoTimestamp));
}

export function minutesByDay(sessions: FocusSession[]) {
  const map = new Map<string, number>();
  for (const session of sessions) {
    const key = localDay(session.started_at);
    map.set(key, (map.get(key) ?? 0) + session.minutes);
  }
  return map;
}

/**
 * Sequência flexível: dias seguidos com foco, permitindo 1 dia de descanso por semana
 * (de segunda a domingo) sem quebrar a sequência. Hoje só conta se já houver foco.
 */
export function flexibleStreak(sessions: FocusSession[], today: string): { days: number; restUsedThisWeek: boolean } {
  const byDay = minutesByDay(sessions);
  let days = 0;
  let restUsedThisWeek = false;
  const restWeeks = new Set<string>();
  let cursor = (byDay.get(today) ?? 0) > 0 ? today : shiftDay(today, -1);
  for (let i = 0; i < 400; i++) {
    const [y, m, d] = cursor.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    const monday = isoDay(new Date(y, m - 1, d - ((date.getDay() + 6) % 7)));
    if ((byDay.get(cursor) ?? 0) > 0) {
      days++;
    } else if (!restWeeks.has(monday) && days > 0) {
      restWeeks.add(monday); // descanso usado nesta semana
    } else {
      break;
    }
    cursor = shiftDay(cursor, -1);
  }
  const [ty, tm, td] = today.split('-').map(Number);
  const todayDate = new Date(ty, tm - 1, td);
  const thisMonday = isoDay(new Date(ty, tm - 1, td - ((todayDate.getDay() + 6) % 7)));
  restUsedThisWeek = restWeeks.has(thisMonday);
  return { days, restUsedThisWeek };
}

export interface TodayStats {
  overdue: Task[];
  today: Task[];
  upcoming: Task[];
  doneToday: Task[];
  pinned: Task[];
  pendingCount: number;
  doneThisWeek: number;
  focusToday: number;
  focusWeek: number;
  streak: number;
  restUsedThisWeek: boolean;
  blocksToday: StudyBlock[];
}

export function computeStats(tasks: Task[], sessions: FocusSession[], blocks: StudyBlock[], today: string): TodayStats {
  const pending = tasks.filter((task) => !task.done);
  const overdue = pending.filter((task) => task.due_date < today);
  const dueToday = pending.filter((task) => task.due_date === today);
  const weekEnd = shiftDay(today, 7);
  const upcoming = pending.filter((task) => task.due_date > today && task.due_date <= weekEnd);
  const doneToday = tasks.filter((task) => task.done && task.done_at && localDay(task.done_at) === today && task.due_date <= today);
  const pinned = tasks.filter((task) => task.pinned_on === today);
  const weekStart = shiftDay(today, -6);
  const doneThisWeek = tasks.filter((task) => task.done && task.done_at && localDay(task.done_at) >= weekStart).length;
  const byDay = minutesByDay(sessions);
  let focusWeek = 0;
  for (let offset = 0; offset < 7; offset++) focusWeek += byDay.get(shiftDay(today, -offset)) ?? 0;
  const { days, restUsedThisWeek } = flexibleStreak(sessions, today);
  const blocksToday = blocks.filter((block) => block.day <= today && !block.done && tasks.some((t) => t.id === block.task_id && !t.done && t.due_date >= today));
  return {
    overdue,
    today: dueToday,
    upcoming,
    doneToday,
    pinned,
    pendingCount: pending.length,
    doneThisWeek,
    focusToday: byDay.get(today) ?? 0,
    focusWeek,
    streak: days,
    restUsedThisWeek,
    blocksToday,
  };
}

/** Plano de revisão para uma prova: blocos em D-7, D-4, D-2 e D-1 (só os que ainda estão no futuro). */
export function planStudyBlocks(examDate: string, today: string, minutes = 25): { day: string; minutes: number }[] {
  const offsets = [7, 4, 2, 1];
  const days = offsets.map((offset) => shiftDay(examDate, -offset)).filter((day) => day >= today && day < examDate);
  if (days.length === 0 && examDate > today) days.push(today); // prova muito próxima: um bloco hoje
  return Array.from(new Set(days)).sort().map((day) => ({ day, minutes }));
}
