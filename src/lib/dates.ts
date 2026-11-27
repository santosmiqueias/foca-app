import type { TaskKind } from './types';

const DAY = 86_400_000;
const weekdays = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

export function toISODate(date: Date) {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

export function fromISODate(value: string) {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayISO(offset = 0) {
  const now = new Date();
  return toISODate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset));
}

export function daysUntil(value: string) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((fromISODate(value).getTime() - today.getTime()) / DAY);
}

/** "Hoje", "Amanhã", "Sexta", "12 de dez." */
export function shortDateLabel(value: string) {
  const days = daysUntil(value);
  if (days === 0) return 'Hoje';
  if (days === 1) return 'Amanhã';
  if (days === -1) return 'Ontem';
  if (days > 1 && days < 7) {
    const name = weekdays[fromISODate(value).getDay()];
    return name.charAt(0).toUpperCase() + name.slice(1);
  }
  return fromISODate(value).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' });
}

/** "Hoje", "Amanhã", "Ontem" ou "Sex, 12/12" (dia da semana abreviado + data). */
export function relativeDateLabel(value: string) {
  const days = daysUntil(value);
  if (days === 0) return 'Hoje';
  if (days === 1) return 'Amanhã';
  if (days === -1) return 'Ontem';
  const date = fromISODate(value);
  const weekday = date.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${dd}/${mm}`;
}

export type DueTone = 'overdue' | 'today' | 'soon' | 'later' | 'done';

export function dueInfo(value: string, done: boolean): { tone: DueTone; label: string } {
  if (done) return { tone: 'done', label: 'Concluída' };
  const days = daysUntil(value);
  if (days < 0) return { tone: 'overdue', label: days === -1 ? 'Atrasada há 1 dia' : `Atrasada há ${-days} dias` };
  if (days === 0) return { tone: 'today', label: 'Vence hoje' };
  if (days === 1) return { tone: 'soon', label: 'Vence amanhã' };
  if (days <= 3) return { tone: 'soon', label: `Em ${days} dias` };
  return { tone: 'later', label: `Em ${days} dias` };
}

export function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export const kindLabels: Record<TaskKind, string> = { tarefa: 'Tarefa', prova: 'Prova', trabalho: 'Trabalho' };

export { parseQuickAdd, type ParsedTask } from './parser';
