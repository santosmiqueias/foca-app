import { describe, expect, it } from '@jest/globals';
import { buildReminderPlan, MAX_SCHEDULED } from '../reminderPlan';
import type { Task } from '../types';

const now = new Date(2026, 10, 27, 10, 0, 0); // sexta 27/11, 10h
const settings: { reminderHour: number; examLeadDays: number; ritualHour: number | null; weeklyReview: boolean } = { reminderHour: 9, examLeadDays: 3, ritualHour: null, weeklyReview: false };
const task = (id: string, extra: Partial<Task> = {}): Task => ({
  id, user_id: 'u', title: id, kind: 'tarefa', subject: null, due_date: '2026-11-30', due_time: null, remind: true, notes: null,
  done: false, done_at: null, pinned_on: null, created_at: '', updated_at: '', deleted_at: null, ...extra,
});
const keys = (tasks: Task[], s = settings) => buildReminderPlan({ tasks, blocks: [], settings: s, name: 'Ana', now }).map((r) => `${r.key}@${r.date.getDate()}/${r.date.getHours()}:${String(r.date.getMinutes()).padStart(2, '0')}`);

describe('plano de lembretes', () => {
  it('véspera e dia no horário escolhido', () => {
    expect(keys([task('a')])).toEqual(['a:eve@29/9:00', 'a:day@30/9:00']);
  });
  it('respeita a preferência de horário', () => {
    expect(keys([task('a')], { ...settings, reminderHour: 20 })).toEqual(['a:eve@29/20:00', 'a:day@30/20:00']);
  });
  it('com horário na tarefa: avisa 1h antes', () => {
    expect(keys([task('a', { due_time: '14:30' })])).toEqual(['a:eve@29/9:00', 'a:day@30/13:30']);
  });
  it('prova: aviso extra N dias antes (se ainda no futuro)', () => {
    expect(keys([task('p', { kind: 'prova', due_date: '2026-12-05' })])).toEqual(['p:lead@2/9:00', 'p:eve@4/9:00', 'p:day@5/9:00']);
  });
  it('ignora concluídas, sem lembrete e horários que já passaram', () => {
    expect(keys([task('feita', { done: true }), task('mudo', { remind: false }), task('hoje', { due_date: '2026-11-27' })])).toEqual([]);
  });
  it('ritual diário e resumo de domingo', () => {
    const plan = keys([], { ...settings, ritualHour: 8, weeklyReview: true });
    expect(plan[0]).toBe('ritual:2026-11-28@28/8:00'); // hoje às 8h já passou
    expect(plan).toContain('weekly:2026-11-29@29/19:00');
  });
  it('não passa do limite do iOS', () => {
    const many = Array.from({ length: 60 }, (_, i) => task(`t${i}`, { due_date: '2026-12-10' }));
    expect(buildReminderPlan({ tasks: many, blocks: [], settings, name: '', now })).toHaveLength(MAX_SCHEDULED);
  });
});
