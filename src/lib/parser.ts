import type { TaskKind } from './types';

/**
 * Interpretador da criação rápida: transforma "prova de cálculo sexta às 14h" em
 * { título, tipo, matéria, data, horário }. É puro (sem efeitos), para ser testado com uma data fixa.
 */
export interface ParsedTask {
  title: string;
  kind: TaskKind;
  subject: string | null;
  due_date: string; // AAAA-MM-DD
  due_time: string | null; // HH:MM
  /** true quando nenhuma data foi encontrada na frase e usamos "amanhã" como palpite. */
  dateGuessed: boolean;
}

export interface ParseOptions {
  /** Matérias que o usuário já usa: ajudam a reconhecer "cálculo" como "Cálculo I". */
  subjects?: string[];
  /** Data de referência ("hoje"). Padrão: agora. */
  now?: Date;
}

const MONTHS: Record<string, number> = {
  janeiro: 0, jan: 0, fevereiro: 1, fev: 1, marco: 2, mar: 2, abril: 3, abr: 3, maio: 4, mai: 4, junho: 5, jun: 5,
  julho: 6, jul: 6, agosto: 7, ago: 7, setembro: 8, set: 8, outubro: 9, out: 9, novembro: 10, nov: 10, dezembro: 11, dez: 11,
};
const NUMBER_WORDS: Record<string, number> = {
  um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10,
  onze: 11, doze: 12, quinze: 15, vinte: 20, trinta: 30,
};
// Índice = getDay(): 0 domingo … 6 sábado. Já sem acentos (o texto é normalizado antes).
const WEEKDAYS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
const KIND_WORDS: { kind: TaskKind; words: string[] }[] = [
  { kind: 'prova', words: ['prova', 'avaliacao', 'teste', 'exame', 'simulado', 'p1', 'p2', 'p3', 'ap1', 'ap2', 'av1', 'av2', 'recuperacao'] },
  { kind: 'trabalho', words: ['trabalho', 'projeto', 'seminario', 'apresentacao', 'tcc', 'artigo', 'relatorio', 'monografia'] },
];
// Palavras que costumam vir antes da matéria: "prova DE cálculo", "lista DA disciplina".
const SUBJECT_LEADS = ['prova', 'avaliacao', 'teste', 'exame', 'simulado', 'trabalho', 'projeto', 'seminario', 'apresentacao', 'lista', 'atividade', 'exercicios', 'exercicio', 'relatorio', 'resumo', 'leitura', 'estudar', 'revisar', 'revisao', 'p1', 'p2', 'p3'];

/** Remove acentos e passa para minúsculas, preservando o tamanho do texto (para recortar o original). */
export function normalize(text: string) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function iso(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function addDays(base: Date, days: number) {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
}

function toNumber(token: string) {
  return /^\d+$/.test(token) ? Number(token) : NUMBER_WORDS[token] ?? NaN;
}

/** Recorta trechos do texto: trabalha sobre o normalizado, mas remove do original na mesma posição. */
class Cutter {
  original: string;
  norm: string;
  constructor(text: string) {
    this.original = ` ${text.normalize('NFC')} `;
    this.norm = normalize(this.original);
  }
  /** Procura no texto normalizado (padrão) ou no original em minúsculas (quando o acento importa, ex.: "às"). */
  take(regex: RegExp, onOriginal = false): RegExpMatchArray | null {
    const match = (onOriginal ? this.original.toLowerCase() : this.norm).match(regex);
    if (!match || match.index === undefined) return null;
    const start = match.index;
    const end = start + match[0].length;
    this.original = `${this.original.slice(0, start)} ${this.original.slice(end)}`;
    this.norm = `${this.norm.slice(0, start)} ${this.norm.slice(end)}`;
    return match;
  }
}

function parseDate(cut: Cutter, today: Date): string | null {
  const rules: [RegExp, (m: RegExpMatchArray) => Date | null][] = [
    [/\s(depois de amanha)\s/, () => addDays(today, 2)],
    [/\s(hoje)\s/, () => today],
    [/\s(amanha)\s/, () => addDays(today, 1)],
    [/\s(?:na |para a |pra )?(semana que vem|proxima semana)\s/, () => addDays(today, 7)],
    [/\s(?:no |ate o |para o )?(fim|final) do mes\s/, () => new Date(today.getFullYear(), today.getMonth() + 1, 0)],
    [/\s(?:em|daqui a|daqui)\s+(\d+|[a-z]+)\s+(dias?|semanas?)\s/, (m) => {
      const n = toNumber(m[1]);
      if (!Number.isFinite(n) || n <= 0) return null;
      return addDays(today, m[2].startsWith('semana') ? n * 7 : n);
    }],
    // 15/12, 15/12/26, 15-12-2026
    [/\s(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\s/, (m) => {
      const day = Number(m[1]);
      const month = Number(m[2]) - 1;
      let year = m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : today.getFullYear();
      let date = new Date(year, month, day);
      if (!m[3] && date < today) { year += 1; date = new Date(year, month, day); }
      return date.getMonth() === month && date.getDate() === day ? date : null;
    }],
    // 15 de dezembro, 15 dez, dia 15 de dezembro
    [/\s(?:dia\s+)?(\d{1,2})\s+(?:de\s+)?(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)(?:\s+(?:de\s+)?(\d{4}))?\s/, (m) => {
      const day = Number(m[1]);
      const month = MONTHS[m[2]];
      let year = m[3] ? Number(m[3]) : today.getFullYear();
      let date = new Date(year, month, day);
      if (!m[3] && date < today) { year += 1; date = new Date(year, month, day); }
      return date.getMonth() === month ? date : null;
    }],
    // dia 15 (próxima ocorrência desse dia)
    [/\s(?:no |para o |ate o )?dia\s+(\d{1,2})\s/, (m) => {
      const day = Number(m[1]);
      if (day < 1 || day > 31) return null;
      for (let add = 0; add < 3; add++) {
        const date = new Date(today.getFullYear(), today.getMonth() + add, day);
        if (date.getDate() === day && date >= today) return date;
      }
      return null;
    }],
  ];
  for (const [regex, build] of rules) {
    const snapshot = { o: cut.original, n: cut.norm };
    const match = cut.take(regex);
    if (!match) continue;
    const date = build(match);
    if (date) return iso(date);
    cut.original = snapshot.o; // não era uma data válida: devolve o texto
    cut.norm = snapshot.n;
  }

  // Dias da semana: "sexta", "na sexta-feira", "próxima sexta", "sexta que vem", "até quinta".
  for (let index = 0; index < WEEKDAYS.length; index++) {
    const name = WEEKDAYS[index];
    const regex = new RegExp(`\\s(?:(?:na|no|ate|ate a|ate o|para|pra|nesta|neste|esta|este|proxima|proximo)\\s+)?${name}(?!\\s+(?:chamada|parte|etapa|lista|fase|unidade|prova|versao|opcao))(?:-feira| feira)?(?:\\s+que vem)?\\s`);
    if (cut.take(regex)) {
      const diff = (index - today.getDay() + 7) % 7 || 7;
      return iso(addDays(today, diff));
    }
  }
  return null;
}

function parseTime(cut: Cutter): string | null {
  // "às" com acento é claramente horário; sem acento ("as") só vale com "h"/"horas", para não confundir com o artigo.
  const patterns: [RegExp, boolean][] = [
    [/\s(?:até\s+)?às\s+(\d{1,2})(?:[:h](\d{2}))?\s*(?:h|horas?)?\s/, true], // às 14, às 14h, às 14h30, às 9:15
    [/\s(?:as|ate as)\s+(\d{1,2})(?:[:h](\d{2}))?\s*(?:h|horas?)\s/, false], // as 14h
    [/\s(\d{1,2})[:h](\d{2})\s/, false], // 14:30, 14h30
    [/\s(\d{1,2})\s?(?:h|horas)\s/, false], // 14h, 14 horas
  ];
  for (const [regex, onOriginal] of patterns) {
    const snapshot = { o: cut.original, n: cut.norm };
    const match = cut.take(regex, onOriginal);
    if (!match) continue;
    const hour = Number(match[1]);
    const minute = match[2] ? Number(match[2]) : 0;
    if (hour <= 23 && minute <= 59) return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    cut.original = snapshot.o;
    cut.norm = snapshot.n;
  }
  return null;
}

function detectKind(normTitle: string): TaskKind {
  const words = normTitle.split(/[^a-z0-9]+/);
  for (const { kind, words: keys } of KIND_WORDS) if (words.some((word) => keys.includes(word))) return kind;
  return 'tarefa';
}

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function detectSubject(title: string, known: string[]): string | null {
  const normTitle = normalize(title);
  // 1) Matéria já usada pelo usuário aparecendo na frase (mais longa primeiro).
  const sorted = [...known].sort((a, b) => b.length - a.length);
  for (const subject of sorted) {
    const normSubject = normalize(subject).trim();
    if (normSubject.length < 2) continue;
    const firstWord = normSubject.split(/\s+/)[0];
    const re = new RegExp(`(^|[^a-z0-9])(${escapeRegex(normSubject)}|${escapeRegex(firstWord)})([^a-z0-9]|$)`);
    if (firstWord.length >= 3 && re.test(normTitle)) return subject;
  }
  // 2) Padrão "<tipo> de/da/do <matéria>".
  const leads = SUBJECT_LEADS.map(escapeRegex).join('|');
  const match = normTitle.match(new RegExp(`(?:^|\\s)(?:${leads})(?:\\s+\\d+)?\\s+(?:de|da|do|das|dos|sobre|em)\\s+(.+)$`));
  if (!match || match.index === undefined) return null;
  const start = normTitle.length - match[1].length;
  const raw = title.slice(start).replace(/\s+(?:para|pra|com|no|na)\s.*$/i, '').trim();
  if (raw.length < 2 || raw.length > 40) return null;
  return capitalize(raw);
}

function escapeRegex(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function parseQuickAdd(input: string, options: ParseOptions = {}): ParsedTask {
  const now = options.now ?? new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const cut = new Cutter(input.trim());

  const due_time = parseTime(cut);
  const date = parseDate(cut, today);
  const title = capitalize(cut.original.replace(/\s+/g, ' ').trim());

  return {
    title,
    kind: detectKind(normalize(title)),
    subject: detectSubject(title, options.subjects ?? []),
    due_date: date ?? iso(addDays(today, 1)),
    due_time,
    dateGuessed: !date,
  };
}
