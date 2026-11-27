import { describe, expect, it } from '@jest/globals';
import { parseQuickAdd } from '../parser';

// Sexta-feira, 27/11/2026, 10h.
const now = new Date(2026, 10, 27, 10, 0, 0);
const parse = (text: string, subjects: string[] = []) => parseQuickAdd(text, { now, subjects });

describe('datas relativas', () => {
  it.each([
    ['ler capítulo hoje', '2026-11-27'],
    ['lista 3 amanhã', '2026-11-28'],
    ['lista 3 amanha', '2026-11-28'],
    ['trabalho de BD depois de amanhã', '2026-11-29'],
    ['seminário semana que vem', '2026-12-04'],
    ['resumo na próxima semana', '2026-12-04'],
    ['relatório em 3 dias', '2026-11-30'],
    ['relatório daqui a 2 semanas', '2026-12-11'],
    ['leitura em cinco dias', '2026-12-02'],
    ['entregar até o fim do mês', '2026-11-30'],
  ])('%s → %s', (text, date) => {
    const result = parse(text);
    expect(result.due_date).toBe(date);
    expect(result.dateGuessed).toBe(false);
  });
});

describe('datas absolutas', () => {
  it.each([
    ['entregar relatório 15/12', '2026-12-15'],
    ['prova 03/02/27', '2027-02-03'],
    ['prova 10/11', '2027-11-10'], // já passou este ano → próximo ano
    ['prova de cálculo 15 de dezembro', '2026-12-15'],
    ['prova de cálculo dia 15 de dezembro', '2026-12-15'],
    ['apresentação 2 dez', '2026-12-02'],
    ['prova dia 15', '2026-12-15'], // dia 15 de novembro já passou → dezembro
    ['trabalho dia 30', '2026-11-30'],
  ])('%s → %s', (text, date) => {
    expect(parse(text).due_date).toBe(date);
  });

  it('ignora datas impossíveis e cai no palpite', () => {
    const result = parse('prova 31/02');
    expect(result.dateGuessed).toBe(true);
    expect(result.due_date).toBe('2026-11-28');
  });
});

describe('dias da semana', () => {
  it.each([
    ['P1 de física na sexta', '2026-12-04'], // hoje é sexta → próxima sexta
    ['prova segunda', '2026-11-30'],
    ['prova segunda-feira', '2026-11-30'],
    ['trabalho até quarta', '2026-12-02'],
    ['lista próxima terça', '2026-12-01'],
    ['simulado sábado', '2026-11-28'],
    ['leitura quinta que vem', '2026-12-03'],
  ])('%s → %s', (text, date) => {
    expect(parse(text).due_date).toBe(date);
  });

  it('não confunde "segunda chamada" com segunda-feira', () => {
    const result = parse('prova de segunda chamada de cálculo');
    expect(result.dateGuessed).toBe(true);
    expect(result.title).toBe('Prova de segunda chamada de cálculo');
  });
});

describe('horário', () => {
  it.each([
    ['prova de cálculo sexta às 14h', '14:00', '2026-12-04'],
    ['prova amanhã às 9', '09:00', '2026-11-28'],
    ['reunião do grupo hoje 14:30', '14:30', '2026-11-27'],
    ['apresentação 15/12 às 19h30', '19:30', '2026-12-15'],
    ['prova amanhã 8h', '08:00', '2026-11-28'],
  ])('%s → %s', (text, time, date) => {
    const result = parse(text);
    expect(result.due_time).toBe(time);
    expect(result.due_date).toBe(date);
  });

  it('não confunde artigo "as" ou intervalo com horário', () => {
    expect(parse('revisar as 3 listas amanhã').due_time).toBeNull();
    expect(parse('exercícios 1 a 5 amanhã').due_time).toBeNull();
  });
});

describe('tipo e título', () => {
  it.each([
    ['prova de cálculo sexta', 'prova', 'Prova de cálculo'],
    ['simulado enem sábado', 'prova', 'Simulado enem'],
    ['P2 de física amanhã', 'prova', 'P2 de física'],
    ['apresentação de história 15/12', 'trabalho', 'Apresentação de história'],
    ['TCC capítulo 2 em 10 dias', 'trabalho', 'TCC capítulo 2'],
    ['ler capítulo 5 amanhã', 'tarefa', 'Ler capítulo 5'],
  ])('%s → %s', (text, kind, title) => {
    const result = parse(text);
    expect(result.kind).toBe(kind);
    expect(result.title).toBe(title);
  });

  it('sem data: usa amanhã e marca como palpite', () => {
    const result = parse('estudar para avaliação');
    expect(result).toMatchObject({ due_date: '2026-11-28', dateGuessed: true, kind: 'prova', due_time: null });
  });
});

describe('matéria', () => {
  it.each([
    ['prova de cálculo sexta', 'Cálculo'],
    ['lista 3 de física amanhã', 'Física'],
    ['trabalho de BD 15/12', 'BD'],
    ['resumo da história do Brasil hoje', 'História do Brasil'],
  ])('%s → %s', (text, subject) => {
    expect(parse(text).subject).toBe(subject);
  });

  it('reconhece matérias que o usuário já usa', () => {
    expect(parse('prova de cálculo sexta', ['Cálculo I', 'Banco de Dados']).subject).toBe('Cálculo I');
    expect(parse('estudar banco amanhã', ['Cálculo I', 'Banco de Dados']).subject).toBe('Banco de Dados');
  });

  it('não inventa matéria', () => {
    expect(parse('ler capítulo 5 amanhã').subject).toBeNull();
    expect(parse('estudar para avaliação').subject).toBeNull();
  });
});
