import { describe, expect, it } from '@jest/globals';
import { ALL_DAYS, buildHabitPlan, describeDays, habitsForDay, habitStreak, isValidTime, MAX_HABIT_REMINDERS, toggleLog, WEEKDAYS, type Habit } from '../habits';

const now = new Date(2026, 10, 27, 10, 0, 0); // sexta 27/11, 10h
const created = new Date(2026, 10, 1, 8, 0, 0).toISOString();
const habit = (id: string, extra: Partial<Habit> = {}): Habit => ({
  id, title: id, time: '07:00', days: ALL_DAYS, remind: true, created_at: created, updated_at: created, ...extra,
});
const keys = (habits: Habit[], log = {}, daysAhead = 3) =>
  buildHabitPlan({ habits, log, now, daysAhead }).map((r) => `${r.key}@${r.date.getDate()}/${r.date.getHours()}:${String(r.date.getMinutes()).padStart(2, '0')}`);

describe('plano de lembretes de hábitos', () => {
  it('um aviso por dia no horário, pulando o que já passou hoje', () => {
    expect(keys([habit('agua', { time: '06:05' }), habit('estudo', { time: '20:00' })])).toEqual([
      'estudo:2026-11-27@27/20:00',
      'agua:2026-11-28@28/6:05',
      'estudo:2026-11-28@28/20:00',
      'agua:2026-11-29@29/6:05',
      'estudo:2026-11-29@29/20:00',
    ]);
  });
  it('só nos dias escolhidos (seg a sex)', () => {
    // 27 = sexta, 28 = sábado, 29 = domingo, 30 = segunda
    expect(keys([habit('trabalho', { time: '18:30', days: WEEKDAYS })], {}, 4)).toEqual(['trabalho:2026-11-27@27/18:30', 'trabalho:2026-11-30@30/18:30']);
  });
  it('feito hoje: o aviso de hoje some', () => {
    expect(keys([habit('academia', { time: '18:00' })], { academia: ['2026-11-27'] }, 2)).toEqual(['academia:2026-11-28@28/18:00']);
  });
  it('ignora hábitos sem lembrete', () => {
    expect(keys([habit('mudo', { time: '20:00', remind: false })])).toEqual([]);
  });
  it('não passa do limite reservado para hábitos', () => {
    const many = Array.from({ length: 10 }, (_, i) => habit(`h${i}`, { time: '21:00' }));
    expect(buildHabitPlan({ habits: many, log: {}, now })).toHaveLength(MAX_HABIT_REMINDERS);
  });
});

describe('sequência', () => {
  it('conta dias seguidos e não quebra se hoje ainda não foi feito', () => {
    const log = { a: ['2026-11-24', '2026-11-25', '2026-11-26'] };
    expect(habitStreak(habit('a'), log, '2026-11-27')).toBe(3);
    expect(habitStreak(habit('a'), { a: [...log.a, '2026-11-27'] }, '2026-11-27')).toBe(4);
  });
  it('quebra quando falta um dia', () => {
    expect(habitStreak(habit('a'), { a: ['2026-11-23', '2026-11-25', '2026-11-26'] }, '2026-11-27')).toBe(2);
  });
  it('dias fora da rotina não quebram a sequência', () => {
    // seg a sex: sexta 20 e segunda 23 seguidos, apesar do fim de semana no meio
    const h = habit('t', { days: WEEKDAYS });
    expect(habitStreak(h, { t: ['2026-11-20', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26'] }, '2026-11-27')).toBe(5);
  });
});

describe('utilidades', () => {
  it('marca, desmarca e limpa histórico antigo', () => {
    const marked = toggleLog({ a: ['2026-01-01'] }, 'a', '2026-11-27');
    expect(marked.a).toEqual(['2026-11-27']);
    expect(toggleLog(marked, 'a', '2026-11-27').a).toEqual([]);
    expect(toggleLog(marked, 'a', '2026-11-27', true).a).toEqual(['2026-11-27']);
  });
  it('descreve os dias', () => {
    expect(describeDays(ALL_DAYS)).toBe('Todo dia');
    expect(describeDays(WEEKDAYS)).toBe('Seg a sex');
    expect(describeDays([0, 6])).toBe('Fim de semana');
    expect(describeDays([0, 3, 1])).toBe('Seg, Qua, Dom');
  });
  it('ordena os hábitos do dia pelo horário', () => {
    expect(habitsForDay([habit('b', { time: '20:00' }), habit('a', { time: '06:00' }), habit('fds', { days: [0] })], '2026-11-27').map((h) => h.id)).toEqual(['a', 'b']);
  });
  it('valida horário', () => {
    expect(isValidTime('06:05')).toBe(true);
    expect(isValidTime('24:00')).toBe(false);
    expect(isValidTime('6:05')).toBe(false);
  });
});
