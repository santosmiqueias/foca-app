import type { Group, Task } from './types';

/**
 * Regras de papel das turmas, espelhando as políticas do banco (migração 0005).
 * O banco é quem garante; aqui só escondemos o que a pessoa não pode fazer.
 */

export function isClassGroup(group: Pick<Group, 'kind'> | undefined): boolean {
  return group?.kind === 'aula';
}

/** Colaborativa: qualquer membro publica. Aula: só professor. */
export function canPostInGroup(group: Pick<Group, 'kind' | 'my_role'> | undefined): boolean {
  if (!group) return false;
  return !isClassGroup(group) || group.my_role === 'professor';
}

/** Editar ou excluir um prazo da turma: autor ou dono, e ainda com permissão de publicar. */
export function canEditGroupTask(
  task: Pick<Task, 'created_by'>,
  group: Pick<Group, 'kind' | 'my_role' | 'owner_id'> | undefined,
  userId: string | undefined,
): boolean {
  if (!group || !userId) return false;
  const isAuthorOrOwner = task.created_by === userId || group.owner_id === userId;
  return isAuthorOrOwner && canPostInGroup(group);
}

/** Rótulo curto para a tela: "Professor", "Aluno" ou vazio na turma colaborativa. */
export function roleLabel(group: Pick<Group, 'kind' | 'my_role'>): string {
  if (!isClassGroup(group)) return '';
  return group.my_role === 'professor' ? 'Professor' : 'Aluno';
}
