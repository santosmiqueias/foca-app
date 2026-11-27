export type TaskKind = 'tarefa' | 'prova' | 'trabalho';

export interface Task {
  id: string;
  user_id: string;
  title: string;
  kind: TaskKind;
  subject: string | null;
  due_date: string; // AAAA-MM-DD
  due_time: string | null; // HH:MM (opcional)
  remind: boolean;
  notes: string | null;
  done: boolean;
  done_at: string | null;
  pinned_on: string | null; // AAAA-MM-DD: prioridade escolhida no ritual do dia
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  /** 'group' = prazo compartilhado por uma turma (conclusão é individual). */
  source?: 'own' | 'group';
  group_id?: string;
  group_name?: string;
  created_by?: string | null;
}

export type TaskInput = Pick<Task, 'title' | 'kind' | 'subject' | 'due_date' | 'remind' | 'notes'> & {
  due_time?: string | null;
};

export interface FocusSession {
  id: string;
  user_id: string;
  task_id: string | null;
  minutes: number;
  started_at: string;
}

export interface Subject {
  id: string;
  user_id: string;
  name: string;
  color: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface StudyBlock {
  id: string;
  user_id: string;
  task_id: string;
  day: string; // AAAA-MM-DD
  minutes: number;
  done: boolean;
  done_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface Group {
  id: string;
  name: string;
  code: string;
  owner_id: string;
  created_at: string;
}

export interface GroupTask {
  id: string;
  group_id: string;
  created_by: string | null;
  title: string;
  kind: TaskKind;
  subject: string | null;
  due_date: string;
  due_time: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}
