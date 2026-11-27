-- Índice para a chave estrangeira task_id (usada ao excluir uma tarefa: on delete set null).
create index if not exists focus_sessions_task_id_idx on public.focus_sessions (task_id);
