-- Foca v3, etapa 1: turmas de aula com papéis (professor e aluno).
--
-- Até aqui toda turma era colaborativa: qualquer membro cadastra prazos para todos.
-- Agora existe um segundo tipo, a turma de AULA, em que só professores publicam atividades.
-- As turmas que já existem continuam colaborativas e funcionam exatamente como antes.
--
-- Também fecha uma brecha antiga: a política "members: update own name" deixava o membro
-- alterar a própria linha inteira, inclusive o papel (role) e o group_id. Sem papéis com poder
-- isso não tinha efeito; com professor passaria a ser escalada de privilégio. A correção é
-- por coluna: o usuário só pode alterar o próprio display_name.

-- 1) Tipo de turma --------------------------------------------------------------------------
alter table public.groups add column if not exists kind text not null default 'colaborativa'
  check (kind in ('colaborativa', 'aula'));

-- 2) Papel 'professor' (em turma de aula, 'member' é aluno) ------------------------------------
alter table public.group_members drop constraint if exists group_members_role_check;
alter table public.group_members add constraint group_members_role_check
  check (role in ('owner', 'member', 'professor'));

-- 3) Brecha de escalada: atualização só das colunas permitidas --------------------------------
revoke update on public.group_members from anon, authenticated;
grant update (display_name) on public.group_members to authenticated;

revoke update on public.groups from anon, authenticated;
grant update (name) on public.groups to authenticated;

-- Prazos: autor não pode trocar o prazo de turma nem o autor; só o conteúdo e a exclusão suave.
revoke update on public.group_tasks from anon, authenticated;
grant update (title, kind, subject, due_date, due_time, notes, deleted_at) on public.group_tasks to authenticated;

-- 4) Funções auxiliares (esquema private, fora da API) ----------------------------------------
create or replace function private.is_group_teacher(gid uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.group_members m
    where m.group_id = gid and m.user_id = auth.uid() and m.role = 'professor'
  );
$$;

-- Pode publicar prazo/atividade? Turma colaborativa: qualquer membro. Turma de aula: só professor.
create or replace function private.can_post_in_group(gid uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.groups g
    join public.group_members m on m.group_id = g.id and m.user_id = auth.uid()
    where g.id = gid and (g.kind = 'colaborativa' or m.role = 'professor')
  );
$$;

revoke all on function private.is_group_teacher(uuid) from public, anon;
revoke all on function private.can_post_in_group(uuid) from public, anon;
grant execute on function private.is_group_teacher(uuid) to authenticated;
grant execute on function private.can_post_in_group(uuid) to authenticated;

-- 5) Políticas dos prazos da turma ------------------------------------------------------------
drop policy if exists "group_tasks: members create" on public.group_tasks;
create policy "group_tasks: members create" on public.group_tasks for insert to authenticated
  with check (private.can_post_in_group(group_id) and (select auth.uid()) = created_by);

drop policy if exists "group_tasks: author or owner edits" on public.group_tasks;
create policy "group_tasks: author or owner edits" on public.group_tasks for update to authenticated
  using (((select auth.uid()) = created_by or private.is_group_owner(group_id)) and private.can_post_in_group(group_id))
  with check (private.can_post_in_group(group_id));

drop policy if exists "group_tasks: author or owner deletes" on public.group_tasks;
create policy "group_tasks: author or owner deletes" on public.group_tasks for delete to authenticated
  using (((select auth.uid()) = created_by or private.is_group_owner(group_id)) and private.can_post_in_group(group_id));

-- 6) Criar turma escolhendo o tipo ------------------------------------------------------------
-- A assinatura antiga (2 argumentos) sai para não conflitar com a nova no PostgREST. Chamadas
-- antigas do app, que mandam só group_name e member_name, continuam funcionando pelo padrão.
drop function if exists public.create_group(text, text);

create or replace function public.create_group(group_name text, member_name text default null, group_kind text default 'colaborativa')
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
  if group_kind is null or group_kind not in ('colaborativa', 'aula') then
    raise exception 'tipo de turma invalido';
  end if;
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
  insert into public.groups (name, code, owner_id, kind)
    values (trim(group_name), new_code, auth.uid(), group_kind) returning * into created;
  -- Quem cria turma de aula entra como professor; turma colaborativa mantém o papel 'owner'.
  insert into public.group_members (group_id, user_id, display_name, role)
    values (created.id, auth.uid(), member_name, case when group_kind = 'aula' then 'professor' else 'owner' end);
  return created;
end;
$$;

revoke all on function public.create_group(text, text, text) from public, anon;
grant execute on function public.create_group(text, text, text) to authenticated;

-- join_group não muda: quem entra por código entra como 'member' (aluno, na turma de aula).

-- 7) Dono da turma de aula define professores auxiliares ---------------------------------------
create or replace function public.set_member_role(gid uuid, member_id uuid, new_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.groups;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into g from public.groups where id = gid;
  if g.id is null or g.owner_id <> auth.uid() then raise exception 'apenas o dono da turma'; end if;
  if g.kind <> 'aula' then raise exception 'papeis so existem em turma de aula'; end if;
  if new_role is null or new_role not in ('professor', 'member') then raise exception 'papel invalido'; end if;
  if member_id = g.owner_id then raise exception 'o dono continua professor'; end if;
  update public.group_members set role = new_role where group_id = gid and user_id = member_id;
  if not found then raise exception 'membro nao encontrado'; end if;
end;
$$;

revoke all on function public.set_member_role(uuid, uuid, text) from public, anon;
grant execute on function public.set_member_role(uuid, uuid, text) to authenticated;
