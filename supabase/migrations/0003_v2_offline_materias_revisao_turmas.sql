-- Foca v2: sincronização offline, horário, prioridades do dia, matérias, plano de revisão,
-- turmas (prazos compartilhados), eventos de uso e registro de erros.

-- Utilitário: mantém updated_at sempre atualizado ------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Tarefas: horário opcional, prioridade do dia, sincronização incremental e exclusão suave ----
alter table public.tasks add column if not exists due_time time;
alter table public.tasks add column if not exists pinned_on date;
alter table public.tasks add column if not exists updated_at timestamptz not null default now();
alter table public.tasks add column if not exists deleted_at timestamptz;

drop trigger if exists tasks_set_updated_at on public.tasks;
create trigger tasks_set_updated_at before update on public.tasks
  for each row execute function public.set_updated_at();

create index if not exists tasks_user_updated_idx on public.tasks (user_id, updated_at);
create index if not exists tasks_user_pending_idx on public.tasks (user_id, due_date) where not done and deleted_at is null;

-- Matérias -----------------------------------------------------------------------------------
create table if not exists public.subjects (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 60),
  color       text not null default '#71717A' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz,
  unique (user_id, name)
);
create index if not exists subjects_user_updated_idx on public.subjects (user_id, updated_at);
drop trigger if exists subjects_set_updated_at on public.subjects;
create trigger subjects_set_updated_at before update on public.subjects
  for each row execute function public.set_updated_at();

alter table public.subjects enable row level security;
create policy "subjects: select own" on public.subjects for select to authenticated using ((select auth.uid()) = user_id);
create policy "subjects: insert own" on public.subjects for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "subjects: update own" on public.subjects for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "subjects: delete own" on public.subjects for delete to authenticated using ((select auth.uid()) = user_id);

-- Plano de revisão (blocos de estudo ligados a uma prova) -------------------------------------
create table if not exists public.study_blocks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  task_id     uuid not null references public.tasks (id) on delete cascade,
  day         date not null,
  minutes     integer not null default 25 check (minutes between 5 and 240),
  done        boolean not null default false,
  done_at     timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);
create index if not exists study_blocks_user_updated_idx on public.study_blocks (user_id, updated_at);
create index if not exists study_blocks_task_idx on public.study_blocks (task_id);
drop trigger if exists study_blocks_set_updated_at on public.study_blocks;
create trigger study_blocks_set_updated_at before update on public.study_blocks
  for each row execute function public.set_updated_at();

alter table public.study_blocks enable row level security;
create policy "blocks: select own" on public.study_blocks for select to authenticated using ((select auth.uid()) = user_id);
create policy "blocks: insert own" on public.study_blocks for insert to authenticated
  with check ((select auth.uid()) = user_id and exists (select 1 from public.tasks t where t.id = task_id and t.user_id = (select auth.uid())));
create policy "blocks: update own" on public.study_blocks for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "blocks: delete own" on public.study_blocks for delete to authenticated using ((select auth.uid()) = user_id);

-- Turmas: prazos compartilhados por código ----------------------------------------------------
create table if not exists public.groups (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 60),
  code        text not null unique check (code ~ '^[A-Z0-9]{6}$'),
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);

create table if not exists public.group_members (
  group_id      uuid not null references public.groups (id) on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  display_name  text check (display_name is null or char_length(display_name) <= 60),
  role          text not null default 'member' check (role in ('owner', 'member')),
  joined_at     timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists group_members_user_idx on public.group_members (user_id);

create table if not exists public.group_tasks (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.groups (id) on delete cascade,
  created_by  uuid default auth.uid() references auth.users (id) on delete set null,
  title       text not null check (char_length(title) between 1 and 120),
  kind        text not null default 'tarefa' check (kind in ('tarefa', 'prova', 'trabalho')),
  subject     text check (subject is null or char_length(subject) <= 60),
  due_date    date not null,
  due_time    time,
  notes       text check (notes is null or char_length(notes) <= 500),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);
create index if not exists group_tasks_group_due_idx on public.group_tasks (group_id, due_date);
create index if not exists group_tasks_created_by_idx on public.group_tasks (created_by);
drop trigger if exists group_tasks_set_updated_at on public.group_tasks;
create trigger group_tasks_set_updated_at before update on public.group_tasks
  for each row execute function public.set_updated_at();

create table if not exists public.group_task_done (
  group_task_id  uuid not null references public.group_tasks (id) on delete cascade,
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  done_at        timestamptz not null default now(),
  primary key (group_task_id, user_id)
);
create index if not exists group_task_done_user_idx on public.group_task_done (user_id);

-- Checagem de membro sem recursão de RLS (movidas para o esquema private na migração 0004).
create or replace function public.is_group_member(gid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.group_members m where m.group_id = gid and m.user_id = auth.uid());
$$;

create or replace function public.is_group_owner(gid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.groups g where g.id = gid and g.owner_id = auth.uid());
$$;

alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_tasks enable row level security;
alter table public.group_task_done enable row level security;

create policy "groups: members read" on public.groups for select to authenticated using (public.is_group_member(id));
create policy "groups: owner updates" on public.groups for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "groups: owner deletes" on public.groups for delete to authenticated using ((select auth.uid()) = owner_id);

create policy "members: members read" on public.group_members for select to authenticated using (public.is_group_member(group_id));
create policy "members: leave or owner removes" on public.group_members for delete to authenticated
  using ((select auth.uid()) = user_id or public.is_group_owner(group_id));
create policy "members: update own name" on public.group_members for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "group_tasks: members read" on public.group_tasks for select to authenticated using (public.is_group_member(group_id));
create policy "group_tasks: members create" on public.group_tasks for insert to authenticated
  with check (public.is_group_member(group_id) and (select auth.uid()) = created_by);
create policy "group_tasks: author or owner edits" on public.group_tasks for update to authenticated
  using ((select auth.uid()) = created_by or public.is_group_owner(group_id))
  with check (public.is_group_member(group_id));
create policy "group_tasks: author or owner deletes" on public.group_tasks for delete to authenticated
  using ((select auth.uid()) = created_by or public.is_group_owner(group_id));

create policy "group_done: read own" on public.group_task_done for select to authenticated using ((select auth.uid()) = user_id);
create policy "group_done: mark own" on public.group_task_done for insert to authenticated
  with check ((select auth.uid()) = user_id and exists (
    select 1 from public.group_tasks gt where gt.id = group_task_id and public.is_group_member(gt.group_id)));
create policy "group_done: unmark own" on public.group_task_done for delete to authenticated using ((select auth.uid()) = user_id);

-- Criar turma (gera código e entra como dona) e entrar por código.
create or replace function public.create_group(group_name text, member_name text default null)
returns public.groups
language plpgsql
security definer
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  new_code text;
  created public.groups;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if (select count(*) from public.groups where owner_id = auth.uid()) >= 10 then
    raise exception 'limite de turmas atingido';
  end if;
  loop
    new_code := '';
    for i in 1..6 loop
      new_code := new_code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.groups where code = new_code);
  end loop;
  insert into public.groups (name, code, owner_id) values (trim(group_name), new_code, auth.uid()) returning * into created;
  insert into public.group_members (group_id, user_id, display_name, role) values (created.id, auth.uid(), member_name, 'owner');
  return created;
end;
$$;

create or replace function public.join_group(group_code text, member_name text default null)
returns public.groups
language plpgsql
security definer
set search_path = ''
as $$
declare
  found public.groups;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into found from public.groups where code = upper(trim(group_code));
  if found.id is null then raise exception 'codigo invalido'; end if;
  if (select count(*) from public.group_members where user_id = auth.uid()) >= 20 then
    raise exception 'limite de turmas atingido';
  end if;
  insert into public.group_members (group_id, user_id, display_name) values (found.id, auth.uid(), member_name)
    on conflict (group_id, user_id) do nothing;
  return found;
end;
$$;

revoke all on function public.create_group(text, text) from public, anon;
revoke all on function public.join_group(text, text) from public, anon;
revoke all on function public.is_group_member(uuid) from public, anon;
revoke all on function public.is_group_owner(uuid) from public, anon;
grant execute on function public.create_group(text, text) to authenticated;
grant execute on function public.join_group(text, text) to authenticated;
grant execute on function public.is_group_member(uuid) to authenticated;
grant execute on function public.is_group_owner(uuid) to authenticated;

-- Eventos de uso (analytics mínimo, sem conteúdo das tarefas) e registro de erros -------------
create table if not exists public.events (
  id          bigint generated always as identity primary key,
  user_id     uuid default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 60),
  props       jsonb not null default '{}'::jsonb check (pg_column_size(props) < 2048),
  platform    text check (platform is null or char_length(platform) <= 20),
  app_version text check (app_version is null or char_length(app_version) <= 20),
  created_at  timestamptz not null default now()
);
create index if not exists events_name_created_idx on public.events (name, created_at);
create index if not exists events_user_idx on public.events (user_id);

create table if not exists public.error_logs (
  id          bigint generated always as identity primary key,
  user_id     uuid default auth.uid() references auth.users (id) on delete cascade,
  message     text not null check (char_length(message) <= 1000),
  stack       text check (stack is null or char_length(stack) <= 4000),
  context     jsonb not null default '{}'::jsonb check (pg_column_size(context) < 2048),
  platform    text check (platform is null or char_length(platform) <= 20),
  app_version text check (app_version is null or char_length(app_version) <= 20),
  created_at  timestamptz not null default now()
);
create index if not exists error_logs_created_idx on public.error_logs (created_at);
create index if not exists error_logs_user_idx on public.error_logs (user_id);

alter table public.events enable row level security;
alter table public.error_logs enable row level security;
-- Só gravação, e só em nome do próprio usuário. Ninguém lê pelo app (consulta pelo painel do Supabase).
create policy "events: insert own" on public.events for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "errors: insert own" on public.error_logs for insert to authenticated with check ((select auth.uid()) = user_id);

-- Permissões explícitas da API de dados (projetos novos podem não expor tabelas automaticamente).
grant select, insert, update, delete on public.tasks, public.focus_sessions, public.subjects, public.study_blocks to authenticated;
grant select, update, delete on public.groups to authenticated;
grant select, update, delete on public.group_members to authenticated;
grant select, insert, update, delete on public.group_tasks to authenticated;
grant select, insert, delete on public.group_task_done to authenticated;
grant insert on public.events, public.error_logs to authenticated;
