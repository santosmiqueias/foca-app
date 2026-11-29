import { kindLabels } from './dates';
import { isoDay, shiftDay } from './stats';
import type { StudyBlock, Task } from './types';

export interface PlannedReminder {
  key: string;
  date: Date;
  title: string;
  body: string;
  fingerprint: string;
  taskId?: string;
  kind: 'deadline' | 'exam-lead' | 'ritual' | 'weekly';
}

interface ReminderSettings {
  reminderHour: number;
  examLeadDays: number;
  ritualHour: number | null;
  weeklyReview: boolean;
}

/**
 * O iOS guarda no máximo 64 notificações agendadas por app: 40 para prazos, 20 para hábitos (ver habits.ts)
 * e folga para o timer do foco e os lembretes adiados.
 */
export const MAX_SCHEDULED = 40;

function at(day: string, hour: number, minute = 0) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, hour, minute, 0, 0);
}

/**
 * Calcula (sem efeitos) quais lembretes deveriam estar agendados agora.
 * - Véspera e dia da entrega no horário escolhido; com horário na tarefa, também 1h antes.
 * - Provas: aviso extra N dias antes (preferência).
 * - Ritual diário (3 coisas para hoje) e resumo de domingo, nos próximos 7 dias.
 * Ordena pelos mais próximos e corta no limite do sistema.
 */
export function buildReminderPlan(input: { tasks: Task[]; blocks: StudyBlock[]; settings: ReminderSettings; name: string; now: Date }): PlannedReminder[] {
  const { tasks, blocks, settings, name, now } = input;
  const today = isoDay(now);
  const out: PlannedReminder[] = [];
  const hour = settings.reminderHour;

  for (const task of tasks) {
    if (task.done || !task.remind || task.due_date < today) continue;
    const label = kindLabels[task.kind];
    const isExam = task.kind === 'prova';
    const title = isExam ? 'Prova chegando' : 'Prazo chegando';
    const push = (suffix: string, date: Date, body: string, kind: PlannedReminder['kind'] = 'deadline') => {
      if (date.getTime() <= now.getTime()) return;
      out.push({ key: `${task.id}:${suffix}`, date, title, body, fingerprint: `${date.toISOString()}|${body}`, taskId: task.id, kind });
    };
    const when = task.due_time ? ` às ${task.due_time}` : '';
    push('eve', at(shiftDay(task.due_date, -1), hour), `${label} amanhã${when}: ${task.title}`);
    if (task.due_time) {
      const [h, m] = task.due_time.split(':').map(Number);
      const due = at(task.due_date, h, m);
      const before = new Date(due.getTime() - 60 * 60_000);
      push('day', before.getHours() >= 6 ? before : at(task.due_date, Math.min(hour, h)), `${label} em 1 hora: ${task.title}`);
    } else {
      push('day', at(task.due_date, hour), `${label} hoje: ${task.title}`);
    }
    if (isExam && settings.examLeadDays > 1) {
      const blocksLeft = blocks.filter((b) => b.task_id === task.id && !b.done).length;
      const extra = blocksLeft ? ` Você tem ${blocksLeft} ${blocksLeft === 1 ? 'bloco' : 'blocos'} de revisão planejados.` : ' Que tal montar um plano de revisão?';
      push('lead', at(shiftDay(task.due_date, -settings.examLeadDays), hour), `${label} em ${settings.examLeadDays} dias: ${task.title}.${extra}`, 'exam-lead');
    }
  }

  for (let offset = 0; offset < 7; offset++) {
    const day = shiftDay(today, offset);
    if (settings.ritualHour !== null) {
      const date = at(day, settings.ritualHour);
      if (date > now) {
        const dueThatDay = tasks.filter((t) => !t.done && t.due_date === day).length;
        const revision = blocks.filter((b) => b.day === day && !b.done).length;
        const parts = [dueThatDay ? `${dueThatDay} ${dueThatDay === 1 ? 'entrega' : 'entregas'} hoje` : null, revision ? `${revision} ${revision === 1 ? 'revisão' : 'revisões'}` : null].filter(Boolean);
        const body = parts.length ? `${parts.join(' e ')}. Escolha suas 3 prioridades em 30 segundos.` : 'Escolha suas 3 prioridades do dia em 30 segundos.';
        out.push({ key: `ritual:${day}`, date, title: `Bom dia${name ? `, ${name}` : ''}!`, body, fingerprint: `${date.toISOString()}|${body}`, kind: 'ritual' });
      }
    }
    const [y, m, d] = day.split('-').map(Number);
    if (settings.weeklyReview && new Date(y, m - 1, d).getDay() === 0) {
      const date = at(day, 19);
      if (date > now) {
        const nextWeek = tasks.filter((t) => !t.done && t.due_date > day && t.due_date <= shiftDay(day, 7));
        const exams = nextWeek.filter((t) => t.kind === 'prova').length;
        const body = `Semana que vem: ${nextWeek.length} ${nextWeek.length === 1 ? 'entrega' : 'entregas'}${exams ? `, ${exams} ${exams === 1 ? 'prova' : 'provas'}` : ''}. Veja seu resumo e planeje.`;
        out.push({ key: `weekly:${day}`, date, title: 'Seu resumo da semana', body, fingerprint: `${date.toISOString()}|${body}`, kind: 'weekly' });
      }
    }
  }

  return out.sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, MAX_SCHEDULED);
}
