import { describe, expect, it } from '@jest/globals';
import { canEditGroupTask, canPostInGroup, isClassGroup, roleLabel } from '../groups';

const EU = 'user-eu';
const OUTRO = 'user-outro';

describe('papéis nas turmas', () => {
  it('turma colaborativa: qualquer membro publica', () => {
    expect(canPostInGroup({ kind: 'colaborativa', my_role: 'member' })).toBe(true);
  });

  it('dado antigo sem tipo conta como colaborativa', () => {
    expect(isClassGroup({})).toBe(false);
    expect(canPostInGroup({ my_role: 'member' })).toBe(true);
  });

  it('turma de aula: só professor publica', () => {
    expect(canPostInGroup({ kind: 'aula', my_role: 'professor' })).toBe(true);
    expect(canPostInGroup({ kind: 'aula', my_role: 'member' })).toBe(false);
    expect(canPostInGroup({ kind: 'aula' })).toBe(false);
  });

  it('sem turma não publica', () => {
    expect(canPostInGroup(undefined)).toBe(false);
  });

  it('colaborativa: autor e dono editam, outro membro não', () => {
    const group = { kind: 'colaborativa' as const, my_role: 'member' as const, owner_id: OUTRO };
    expect(canEditGroupTask({ created_by: EU }, group, EU)).toBe(true);
    expect(canEditGroupTask({ created_by: OUTRO }, group, EU)).toBe(false);
    expect(canEditGroupTask({ created_by: OUTRO }, { ...group, owner_id: EU }, EU)).toBe(true);
  });

  it('aula: aluno nunca edita, nem o que publicou quando era professor', () => {
    const aluno = { kind: 'aula' as const, my_role: 'member' as const, owner_id: OUTRO };
    expect(canEditGroupTask({ created_by: EU }, aluno, EU)).toBe(false);
    expect(canEditGroupTask({ created_by: EU }, { ...aluno, my_role: 'professor' }, EU)).toBe(true);
  });

  it('sem usuário logado não edita', () => {
    expect(canEditGroupTask({ created_by: EU }, { kind: 'colaborativa', owner_id: EU }, undefined)).toBe(false);
  });

  it('rótulo do papel só aparece em turma de aula', () => {
    expect(roleLabel({ kind: 'aula', my_role: 'professor' })).toBe('Professor');
    expect(roleLabel({ kind: 'aula', my_role: 'member' })).toBe('Aluno');
    expect(roleLabel({ kind: 'colaborativa', my_role: 'owner' })).toBe('');
  });
});
