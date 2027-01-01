-- Testes de permissão das turmas (colaborativa e de aula). Rodar com: npx supabase test db
-- Cada teste troca de usuário pelas claims do JWT, como o Supabase faz numa requisição real.
begin;
create extension if not exists pgtap with schema extensions;
select plan(23);

-- Usuários ------------------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'prof@teste.dev'),
  ('00000000-0000-0000-0000-0000000000a2', 'aluno@teste.dev'),
  ('00000000-0000-0000-0000-0000000000a3', 'colega@teste.dev'),
  ('00000000-0000-0000-0000-0000000000a4', 'estranho@teste.dev');

-- Turmas: C = colaborativa (dona: colega), A = aula (professor: prof) ---------------------------
insert into public.groups (id, name, code, owner_id, kind) values
  ('00000000-0000-0000-0000-0000000000c1', 'Colaborativa', 'COLAB2', '00000000-0000-0000-0000-0000000000a3', 'colaborativa'),
  ('00000000-0000-0000-0000-0000000000c2', 'Aula', 'AULA22', '00000000-0000-0000-0000-0000000000a1', 'aula');
insert into public.group_members (group_id, user_id, role) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a3', 'owner'),
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a2', 'member'),
  ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000a1', 'professor'),
  ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000a2', 'member');

create function pg_temp.como(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.como(text) to authenticated;

set local role authenticated;

-- 1) Brecha de escalada fechada ---------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a2');
select throws_ok(
  $$ update public.group_members set role = 'professor' where user_id = auth.uid() $$,
  '42501', null, 'aluno não consegue se promover a professor');
select throws_ok(
  $$ update public.group_members set group_id = '00000000-0000-0000-0000-0000000000c1' where user_id = auth.uid() $$,
  '42501', null, 'membro não consegue mudar a própria linha de turma');
select lives_ok(
  $$ update public.group_members set display_name = 'Aluno' where user_id = auth.uid() $$,
  'membro continua podendo mudar o próprio nome');
select throws_ok(
  $$ update public.groups set kind = 'colaborativa' where id = '00000000-0000-0000-0000-0000000000c2' $$,
  '42501', null, 'ninguém muda o tipo da turma por update direto');

-- 2) Turma colaborativa continua como antes ---------------------------------------------------
select lives_ok(
  $$ insert into public.group_tasks (group_id, title, due_date, created_by)
     values ('00000000-0000-0000-0000-0000000000c1', 'Prova colaborativa', current_date + 7, auth.uid()) $$,
  'colaborativa: qualquer membro cadastra prazo');

-- 3) Turma de aula: aluno só lê ----------------------------------------------------------------
select throws_ok(
  $$ insert into public.group_tasks (group_id, title, due_date, created_by)
     values ('00000000-0000-0000-0000-0000000000c2', 'Atividade falsa', current_date + 7, auth.uid()) $$,
  '42501', null, 'aula: aluno não publica atividade');

select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
select lives_ok(
  $$ insert into public.group_tasks (id, group_id, title, kind, due_date, created_by)
     values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000c2', 'Trabalho 1', 'trabalho', current_date + 7, auth.uid()) $$,
  'aula: professor publica atividade');

select pg_temp.como('00000000-0000-0000-0000-0000000000a2');
select is((select count(*)::int from public.group_tasks where group_id = '00000000-0000-0000-0000-0000000000c2'), 1,
  'aula: aluno vê a atividade publicada');
select lives_ok(
  $$ insert into public.group_task_done (group_task_id, user_id) values ('00000000-0000-0000-0000-0000000000e1', auth.uid()) $$,
  'aula: aluno marca a atividade como feita');
update public.group_tasks set title = 'Alterado pelo aluno' where id = '00000000-0000-0000-0000-0000000000e1';
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
select is((select title from public.group_tasks where id = '00000000-0000-0000-0000-0000000000e1'), 'Trabalho 1',
  'aula: update do aluno não altera a atividade');

select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select is((select count(*)::int from public.group_tasks where group_id = '00000000-0000-0000-0000-0000000000c2'), 0,
  'quem não é da turma não vê nada');

-- 4) O professor não move a atividade de turma nem troca o autor --------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
select throws_ok(
  $$ update public.group_tasks set group_id = '00000000-0000-0000-0000-0000000000c1' where id = '00000000-0000-0000-0000-0000000000e1' $$,
  '42501', null, 'atividade não muda de turma');
select throws_ok(
  $$ update public.group_tasks set created_by = '00000000-0000-0000-0000-0000000000a2' where id = '00000000-0000-0000-0000-0000000000e1' $$,
  '42501', null, 'autor da atividade não pode ser trocado');

-- 5) Professor auxiliar -------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a2');
select throws_ok(
  $$ select public.set_member_role('00000000-0000-0000-0000-0000000000c2', auth.uid(), 'professor') $$,
  'P0001', 'apenas o dono da turma', 'aluno não se promove pela função');

select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
select lives_ok(
  $$ select public.set_member_role('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000a2', 'professor') $$,
  'dono promove aluno a professor auxiliar');

select pg_temp.como('00000000-0000-0000-0000-0000000000a2');
select lives_ok(
  $$ insert into public.group_tasks (id, group_id, title, due_date, created_by)
     values ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000c2', 'Lista 2', current_date + 3, auth.uid()) $$,
  'professor auxiliar publica atividade');

select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
select lives_ok(
  $$ select public.set_member_role('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000a2', 'member') $$,
  'dono rebaixa o professor auxiliar');

select pg_temp.como('00000000-0000-0000-0000-0000000000a2');
update public.group_tasks set title = 'Editada depois de rebaixado' where id = '00000000-0000-0000-0000-0000000000e2';
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
select is((select title from public.group_tasks where id = '00000000-0000-0000-0000-0000000000e2'), 'Lista 2',
  'rebaixado não edita mais a atividade que publicou');

select throws_ok(
  $$ select public.set_member_role('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000a1', 'member') $$,
  'P0001', 'o dono continua professor', 'dono não se rebaixa');

select pg_temp.como('00000000-0000-0000-0000-0000000000a3');
select throws_ok(
  $$ select public.set_member_role('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a2', 'professor') $$,
  'P0001', 'papeis so existem em turma de aula', 'turma colaborativa não tem professor');

-- 6) create_group -------------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select is((select kind from public.create_group('Turma antiga', null)), 'colaborativa',
  'chamada antiga (sem tipo) continua criando turma colaborativa');
-- Em dois passos: uma mesma instrução não enxerga o que a função acabou de inserir.
select public.create_group('Banco de Dados', 'Prof. Ana', 'aula');
select is(
  (select m.role from public.groups g
   join public.group_members m on m.group_id = g.id and m.user_id = auth.uid()
   where g.name = 'Banco de Dados'),
  'professor', 'quem cria turma de aula entra como professor');
select throws_ok(
  $$ select public.create_group('X', null, 'secreta') $$,
  'P0001', 'tipo de turma invalido', 'tipo de turma inválido é recusado');

select * from finish();
rollback;
