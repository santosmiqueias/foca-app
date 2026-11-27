export type TaskKind = 'tarefa' | 'prova' | 'trabalho';

export interface Task {
  id: string;
  user_id: string;
  title: string;
  kind: TaskKind;
  subject: string | null;
  due_date: string; // AAAA-MM-DD
  remind: boolean;
  notes: string | null;
  done: boolean;
  done_at: string | null;
  created_at: string;
}

export type TaskInput = Pick<Task, 'title' | 'kind' | 'subject' | 'due_date' | 'remind' | 'notes'>;

export interface FocusSession {
  id: string;
  user_id: string;
  task_id: string | null;
  minutes: number;
  started_at: string;
}
