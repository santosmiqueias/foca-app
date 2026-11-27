-- Move as funções auxiliares de turma para um esquema não exposto pela API (alerta do Supabase Advisor)
-- e adiciona o índice da chave estrangeira groups.owner_id.
create schema if not exists private;
grant usage on schema private to authenticated;

create or replace function private.is_group_member(gid uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.group_members m where m.group_id = gid and m.user_id = auth.uid()); $$;

create or replace function private.is_group_owner(gid uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.groups g where g.id = gid and g.owner_id = auth.uid()); $$;

revoke all on function private.is_group_member(uuid) from public, anon;
revoke all on function private.is_group_owner(uuid) from public, anon;
grant execute on function private.is_group_member(uuid) to authenticated;
grant execute on function private.is_group_owner(uuid) to authenticated;

drop policy "groups: members read" on public.groups;
create policy "groups: members read" on public.groups for select to authenticated using (private.is_group_member(id));
drop policy "members: members read" on public.group_members;
create policy "members: members read" on public.group_members for select to authenticated using (private.is_group_member(group_id));
drop policy "members: leave or owner removes" on public.group_members;
create policy "members: leave or owner removes" on public.group_members for delete to authenticated
  using ((select auth.uid()) = user_id or private.is_group_owner(group_id));
drop policy "group_tasks: members read" on public.group_tasks;
create policy "group_tasks: members read" on public.group_tasks for select to authenticated using (private.is_group_member(group_id));
drop policy "group_tasks: members create" on public.group_tasks;
create policy "group_tasks: members create" on public.group_tasks for insert to authenticated
  with check (private.is_group_member(group_id) and (select auth.uid()) = created_by);
drop policy "group_tasks: author or owner edits" on public.group_tasks;
create policy "group_tasks: author or owner edits" on public.group_tasks for update to authenticated
  using ((select auth.uid()) = created_by or private.is_group_owner(group_id))
  with check (private.is_group_member(group_id));
drop policy "group_tasks: author or owner deletes" on public.group_tasks;
create policy "group_tasks: author or owner deletes" on public.group_tasks for delete to authenticated
  using ((select auth.uid()) = created_by or private.is_group_owner(group_id));
drop policy "group_done: mark own" on public.group_task_done;
create policy "group_done: mark own" on public.group_task_done for insert to authenticated
  with check ((select auth.uid()) = user_id and exists (
    select 1 from public.group_tasks gt where gt.id = group_task_id and private.is_group_member(gt.group_id)));

drop function if exists public.is_group_member(uuid);
drop function if exists public.is_group_owner(uuid);

create index if not exists groups_owner_idx on public.groups (owner_id);
