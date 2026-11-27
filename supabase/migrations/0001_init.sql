-- StudyFlow: estrutura inicial do banco (rode no SQL Editor do Supabase ou com `supabase db push`).

-- Tarefas, provas e trabalhos ------------------------------------------------
create table if not exists public.tasks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 120),
  kind        text not null default 'tarefa' check (kind in ('tarefa', 'prova', 'trabalho')),
  subject     text check (subject is null or char_length(subject) <= 60),
  due_date    date not null,
  remind      boolean not null default true,
  notes       text check (notes is null or char_length(notes) <= 500),
  done        boolean not null default false,
  done_at     timestamptz,
  created_at  timestamptz not null default now()
);

create index if not exists tasks_user_due_idx on public.tasks (user_id, due_date);

-- Sessões de foco (Pomodoro) --------------------------------------------------
create table if not exists public.focus_sessions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  task_id     uuid references public.tasks (id) on delete set null,
  minutes     integer not null check (minutes between 1 and 240),
  started_at  timestamptz not null default now()
);

create index if not exists focus_sessions_user_started_idx on public.focus_sessions (user_id, started_at desc);

-- Segurança: cada usuário só enxerga e altera os próprios dados ----------------
alter table public.tasks enable row level security;
alter table public.focus_sessions enable row level security;

create policy "tasks: select own" on public.tasks for select to authenticated using ((select auth.uid()) = user_id);
create policy "tasks: insert own" on public.tasks for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "tasks: update own" on public.tasks for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "tasks: delete own" on public.tasks for delete to authenticated using ((select auth.uid()) = user_id);

create policy "focus: select own" on public.focus_sessions for select to authenticated using ((select auth.uid()) = user_id);
create policy "focus: insert own" on public.focus_sessions for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "focus: delete own" on public.focus_sessions for delete to authenticated using ((select auth.uid()) = user_id);

-- Exclusão de conta pelo próprio usuário (exigência da App Store e do Google Play).
-- Apaga o usuário de auth.users; tarefas e sessões somem junto (on delete cascade).
create or replace function public.delete_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
