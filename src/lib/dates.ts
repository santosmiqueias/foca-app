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

/**
 * Entende frases como "prova de cálculo sexta", "lista 3 amanhã" ou "trabalho de BD 15/12"
 * e separa o título, o tipo e a data. Assim dá para criar uma tarefa digitando uma linha só.
 */
export function parseQuickAdd(input: string): { title: string; kind: TaskKind; due_date: string } {
  let text = ` ${input.trim()} `;
  let due: string | null = null;

  const rules: [RegExp, () => string][] = [
    [/\s(depois de amanh[ãa])\s/i, () => todayISO(2)],
    [/\s(hoje)\s/i, () => todayISO(0)],
    [/\s(amanh[ãa])\s/i, () => todayISO(1)],
    [/\s(semana que vem|pr[óo]xima semana)\s/i, () => todayISO(7)],
  ];
  for (const [regex, value] of rules) {
    if (!due && regex.test(text)) {
      due = value();
      text = text.replace(regex, ' ');
    }
  }

  if (!due) {
    const dateMatch = text.match(/\s(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\s/);
    if (dateMatch) {
      const now = new Date();
      const day = Number(dateMatch[1]);
      const month = Number(dateMatch[2]) - 1;
      let year = dateMatch[3] ? Number(dateMatch[3].length === 2 ? `20${dateMatch[3]}` : dateMatch[3]) : now.getFullYear();
      let candidate = new Date(year, month, day);
      if (!dateMatch[3] && candidate.getTime() < new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) {
        year += 1;
        candidate = new Date(year, month, day);
      }
      if (candidate.getMonth() === month) {
        due = toISODate(candidate);
        text = text.replace(dateMatch[0], ' ');
      }
    }
  }

  if (!due) {
    const names = ['domingo', 'segunda', 'ter[çc]a', 'quarta', 'quinta', 'sexta', 's[áa]bado'];
    for (let index = 0; index < names.length; index++) {
      const regex = new RegExp(`\\s(?:na |no |at[ée] )?(${names[index]})(?:-feira)?\\s`, 'i');
      if (regex.test(text)) {
        const today = new Date().getDay();
        const diff = (index - today + 7) % 7 || 7;
        due = todayISO(diff);
        text = text.replace(regex, ' ');
        break;
      }
    }
  }

  const lower = text.toLowerCase();
  const kind: TaskKind = /\b(prova|avalia[çc][ãa]o|teste|exame|p1|p2)\b/.test(lower) ? 'prova' : /\b(trabalho|projeto|semin[áa]rio|tcc)\b/.test(lower) ? 'trabalho' : 'tarefa';
  const title = text.replace(/\s+/g, ' ').trim();
  return { title: title.charAt(0).toUpperCase() + title.slice(1), kind, due_date: due ?? todayISO(1) };
}
