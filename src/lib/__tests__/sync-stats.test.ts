import { describe, expect, it } from '@jest/globals';
import { flexibleStreak, planStudyBlocks, computeStats } from '../stats';
import { enqueue, mergeRemote, type OutboxOp } from '../sync';
import type { FocusSession, Task } from '../types';

const session = (day: string, minutes = 25): FocusSession => ({ id: day, user_id: 'u', task_id: null, minutes, started_at: new Date(`${day}T12:00:00`).toISOString() });
const task = (id: string, extra: Partial<Task> = {}): Task => ({
  id, user_id: 'u', title: id, kind: 'tarefa', subject: null, due_date: '2026-11-27', due_time: null, remind: true, notes: null,
  done: false, done_at: null, pinned_on: null, created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z', deleted_at: null, ...extra,
});

describe('sequência flexível', () => {
  it('conta dias seguidos', () => {
    expect(flexibleStreak([session('2026-11-25'), session('2026-11-26'), session('2026-11-27')], '2026-11-27').days).toBe(3);
  });
  it('hoje sem foco não quebra a sequência de ontem', () => {
    expect(flexibleStreak([session('2026-11-25'), session('2026-11-26')], '2026-11-27').days).toBe(2);
  });
  it('perdoa 1 dia por semana', () => {
    // seg 23, ter 24 (descanso), qua 25, qui 26 → 3 dias, descanso usado
    const result = flexibleStreak([session('2026-11-23'), session('2026-11-25'), session('2026-11-26')], '2026-11-26');
    expect(result).toEqual({ days: 3, restUsedThisWeek: true });
  });
  it('dois dias sem foco na mesma semana quebram', () => {
    expect(flexibleStreak([session('2026-11-23'), session('2026-11-26')], '2026-11-26').days).toBe(1);
  });
});

describe('plano de revisão', () => {
  it('cria blocos D-7, D-4, D-2 e D-1', () => {
    expect(planStudyBlocks('2026-12-10', '2026-11-27').map((b) => b.day)).toEqual(['2026-12-03', '2026-12-06', '2026-12-08', '2026-12-09']);
  });
  it('ignora dias que já passaram', () => {
    expect(planStudyBlocks('2026-11-30', '2026-11-27').map((b) => b.day)).toEqual(['2026-11-28', '2026-11-29']);
  });
  it('prova amanhã: um bloco hoje', () => {
    expect(planStudyBlocks('2026-11-28', '2026-11-27').map((b) => b.day)).toEqual(['2026-11-27']);
  });
});

describe('fila offline', () => {
  const base = { attempts: 0, table: 'tasks' as const };
  it('junta criação + edição do mesmo registro', () => {
    let outbox: OutboxOp[] = [];
    outbox = enqueue(outbox, { ...base, opId: '1', type: 'upsert', id: 'a', row: { id: 'a', title: 'x' } });
    outbox = enqueue(outbox, { ...base, opId: '2', type: 'patch', id: 'a', changes: { title: 'y' } });
    expect(outbox).toHaveLength(1);
    expect(outbox[0]).toMatchObject({ type: 'upsert', row: { id: 'a', title: 'y' } });
  });
  it('exclusão substitui operações anteriores', () => {
    let outbox: OutboxOp[] = [{ ...base, opId: '1', type: 'patch', id: 'a', changes: { done: true } }];
    outbox = enqueue(outbox, { ...base, opId: '2', type: 'remove', id: 'a' });
    expect(outbox).toEqual([{ ...base, opId: '2', type: 'remove', id: 'a' }]);
  });
});

describe('mescla com o servidor', () => {
  it('mantém versão local quando há operação pendente', () => {
    const local = [task('a', { title: 'local' })];
    const remote = [task('a', { title: 'servidor', updated_at: '2026-11-27T00:00:00Z' })];
    const outbox: OutboxOp[] = [{ opId: '1', table: 'tasks', type: 'patch', id: 'a', changes: { title: 'local' }, attempts: 0 }];
    expect(mergeRemote(local, remote, outbox, 'tasks')[0].title).toBe('local');
  });
  it('aplica alterações e remove excluídos', () => {
    const local = [task('a'), task('b')];
    const remote = [task('a', { title: 'novo', updated_at: '2026-11-27T00:00:00Z' }), task('b', { deleted_at: '2026-11-27T00:00:00Z', updated_at: '2026-11-27T00:00:00Z' }), task('c')];
    const merged = mergeRemote(local, remote, [], 'tasks');
    expect(merged.map((t) => t.id).sort()).toEqual(['a', 'c']);
    expect(merged.find((t) => t.id === 'a')?.title).toBe('novo');
  });
  it('vence a alteração mais recente', () => {
    const local = [task('a', { title: 'mais nova', updated_at: '2026-11-28T00:00:00Z' })];
    const remote = [task('a', { title: 'antiga', updated_at: '2026-11-27T00:00:00Z' })];
    expect(mergeRemote(local, remote, [], 'tasks')[0].title).toBe('mais nova');
  });
});

describe('estatísticas do dia', () => {
  it('separa atrasadas, hoje, próximos 7 dias e concluídas hoje', () => {
    const today = '2026-11-27';
    const tasks = [
      task('atrasada', { due_date: '2026-11-25' }),
      task('hoje', { due_date: today }),
      task('semana', { due_date: '2026-12-02' }),
      task('longe', { due_date: '2026-12-20' }),
      task('feita', { due_date: today, done: true, done_at: new Date(`${today}T10:00:00`).toISOString() }),
    ];
    const stats = computeStats(tasks, [], [], today);
    expect(stats.overdue.map((t) => t.id)).toEqual(['atrasada']);
    expect(stats.today.map((t) => t.id)).toEqual(['hoje']);
    expect(stats.upcoming.map((t) => t.id)).toEqual(['semana']);
    expect(stats.doneToday.map((t) => t.id)).toEqual(['feita']);
  });
});
