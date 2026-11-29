import { isoDay, shiftDay } from './stats';

/**
 * Hábito da rotina (remédio, água em jejum, academia…): repete em dias da semana, num horário fixo.
 * Fica no aparelho de cada pessoa (não é compartilhado).
 */
export interface Habit {
  id: string;
  title: string;
  time: string; // HH:MM
  days: number[]; // 0 = domingo … 6 = sábado (igual a Date.getDay)
  remind: boolean;
  created_at: string;
  updated_at: string;
}

export type HabitInput = Pick<Habit, 'title' | 'time' | 'days' | 'remind'>;

/** Dias concluídos de cada hábito: id → lista de AAAA-MM-DD. */
export type HabitLog = Record<string, string[]>;

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
export const WEEKDAYS = [1, 2, 3, 4, 5];
/** Ordem de exibição: semana começando na segunda. */
export const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
export const weekdayShort = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/** Sugestões para começar a rotina (abrem o formulário já preenchido). */
export const habitSuggestions: HabitInput[] = [
  { title: 'Tomar o remédio', time: '06:00', days: ALL_DAYS, remind: true },
  { title: 'Beber 500 ml de água em jejum', time: '06:05', days: ALL_DAYS, remind: true },
  { title: 'Sair para o trabalho', time: '07:00', days: WEEKDAYS, remind: true },
  { title: 'Academia', time: '18:00', days: ALL_DAYS, remind: true },
  { title: 'Estudar', time: '20:00', days: ALL_DAYS, remind: true },
];

/** Quantos dias de histórico guardar (o suficiente para a sequência). */
const LOG_DAYS = 120;

export function weekdayOf(day: string) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

export function isDueOn(habit: Pick<Habit, 'days'>, day: string) {
  return habit.days.includes(weekdayOf(day));
}

export function isDoneOn(log: HabitLog, habitId: string, day: string) {
  return (log[habitId] ?? []).includes(day);
}

/** Hábitos do dia, pelo horário. */
export function habitsForDay(habits: Habit[], day: string) {
  return habits.filter((h) => isDueOn(h, day)).sort((a, b) => a.time.localeCompare(b.time));
}

export function isValidTime(value: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  return !!match && Number(match[1]) <= 23 && Number(match[2]) <= 59;
}

/** "Todo dia", "Seg a sex", "Fim de semana" ou a lista dos dias. */
export function describeDays(days: number[]) {
  const set = new Set(days);
  if (set.size === 7) return 'Todo dia';
  if (set.size === 5 && WEEKDAYS.every((d) => set.has(d))) return 'Seg a sex';
  if (set.size === 2 && set.has(0) && set.has(6)) return 'Fim de semana';
  if (set.size === 0) return 'Nenhum dia';
  return DAY_ORDER.filter((d) => set.has(d)).map((d) => weekdayShort[d]).join(', ');
}

/**
 * Dias seguidos (considerando só os dias em que o hábito vale) em que foi feito.
 * Se hoje ainda não foi feito, a sequência não quebra: conta até ontem.
 */
export function habitStreak(habit: Habit, log: HabitLog, today: string) {
  if (habit.days.length === 0) return 0;
  const done = new Set(log[habit.id] ?? []);
  const createdDay = isoDay(new Date(habit.created_at));
  let cursor = done.has(today) ? today : shiftDay(today, -1);
  let streak = 0;
  for (let i = 0; i < LOG_DAYS; i++) {
    if (isDueOn(habit, cursor)) {
      if (done.has(cursor)) streak++;
      else break;
    }
    if (cursor <= createdDay) break;
    cursor = shiftDay(cursor, -1);
  }
  return streak;
}

/** Marca ou desmarca um dia, descartando histórico muito antigo. */
export function toggleLog(log: HabitLog, habitId: string, day: string, done?: boolean): HabitLog {
  const current = new Set(log[habitId] ?? []);
  const shouldBeDone = done ?? !current.has(day);
  if (shouldBeDone) current.add(day);
  else current.delete(day);
  const oldest = shiftDay(day, -LOG_DAYS);
  return { ...log, [habitId]: [...current].filter((d) => d >= oldest).sort() };
}

export interface PlannedHabitReminder {
  key: string;
  date: Date;
  title: string;
  body: string;
  fingerprint: string;
  habitId: string;
}

/**
 * Teto de lembretes de hábitos agendados. O iOS guarda no máximo 64 por app:
 * 40 ficam para os prazos (reminderPlan), 20 para hábitos e sobra folga para o foco e os "Adiar".
 */
export const MAX_HABIT_REMINDERS = 20;

/**
 * Calcula (sem efeitos) os lembretes de hábitos dos próximos dias.
 * Um aviso por ocorrência, sem repetição: se o hábito já foi feito hoje, o aviso de hoje some.
 */
export function buildHabitPlan(input: { habits: Habit[]; log: HabitLog; now: Date; daysAhead?: number }): PlannedHabitReminder[] {
  const { habits, log, now, daysAhead = 7 } = input;
  const today = isoDay(now);
  const out: PlannedHabitReminder[] = [];
  for (let offset = 0; offset < daysAhead; offset++) {
    const day = shiftDay(today, offset);
    const [y, m, d] = day.split('-').map(Number);
    for (const habit of habits) {
      if (!habit.remind || !isDueOn(habit, day) || isDoneOn(log, habit.id, day) || !isValidTime(habit.time)) continue;
      const [hour, minute] = habit.time.split(':').map(Number);
      const date = new Date(y, m - 1, d, hour, minute, 0, 0);
      if (date.getTime() <= now.getTime()) continue;
      const body = 'Já fez? Toque em "Feito" ou adie 15 minutos.';
      out.push({ key: `${habit.id}:${day}`, date, title: habit.title, body, fingerprint: `${date.toISOString()}|${habit.title}`, habitId: habit.id });
    }
  }
  return out.sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, MAX_HABIT_REMINDERS);
}
