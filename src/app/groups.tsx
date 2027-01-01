import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Share, StyleSheet, View } from 'react-native';
import { KindBadge } from '@/components/KindBadge';
import { Screen } from '@/components/Screen';
import { StackHeader } from '@/components/StackHeader';
import { Button, Card, Chip, Icon, Input, Text } from '@/components/ui';
import { friendlyAuthError } from '@/lib/auth';
import { relativeDateLabel } from '@/lib/dates';
import { canPostInGroup, isClassGroup, roleLabel } from '@/lib/groups';
import type { GroupKind } from '@/lib/types';
import { useAuth } from '@/providers/AuthProvider';
import { useData } from '@/providers/DataProvider';
import { useUndo } from '@/providers/UndoProvider';
import { spacing, useAppTheme } from '@/theme';

const APP_LINK = 'https://santosmiqueias.github.io/foca-app/';

/**
 * Turmas por código. Colaborativa: qualquer membro cadastra prazos para todos.
 * De aula: só o professor publica atividades; os alunos recebem e concluem no app.
 */
export default function Groups() {
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const { groups, tasks, createGroup, joinGroup, leaveGroup } = useData();
  const { show } = useUndo();
  const [name, setName] = useState('');
  const [groupKind, setGroupKind] = useState<GroupKind>('colaborativa');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'create' | 'join' | null>(null);
  const [error, setError] = useState('');

  async function run(kind: 'create' | 'join') {
    setError('');
    setBusy(kind);
    try {
      if (kind === 'create') {
        const group = await createGroup(name, groupKind);
        setName('');
        show(groupKind === 'aula' ? `Turma de aula criada. Passe o código ${group.code} para os alunos.` : `Turma criada. Código: ${group.code}`);
      } else {
        const group = await joinGroup(code);
        setCode('');
        show(`Você entrou em ${group.name}.`);
      }
    } catch (err) {
      const message = String((err as { message?: string })?.message ?? '');
      setError(message.includes('codigo invalido') ? 'Código não encontrado. Confira com quem te convidou.' : message.includes('limite') ? 'Você atingiu o limite de turmas.' : friendlyAuthError(err));
    } finally {
      setBusy(null);
    }
  }

  function invite(groupName: string, groupCode: string) {
    Share.share({ message: `Entra na turma "${groupName}" no Foca para ver os prazos que a gente compartilha. Código: ${groupCode}\n${APP_LINK}` }).catch(() => undefined);
  }

  function confirmLeave(id: string, label: string, owner: boolean) {
    const run2 = () => leaveGroup(id).then(() => show(owner ? 'Turma excluída.' : 'Você saiu da turma.')).catch(() => show('Não foi possível agora. Tente de novo.', { tone: 'error' }));
    const text = owner ? `Excluir "${label}" para todos os membros?` : `Sair de "${label}"? Os prazos da turma somem do seu app.`;
    if (Platform.OS === 'web') { if (window.confirm(text)) run2(); return; }
    Alert.alert(owner ? 'Excluir turma?' : 'Sair da turma?', text, [{ text: 'Cancelar', style: 'cancel' }, { text: owner ? 'Excluir' : 'Sair', style: 'destructive', onPress: run2 }]);
  }

  return (
    <Screen>
      <StackHeader title="Turmas" subtitle="Prazos compartilhados com colegas ou publicados pelo professor. Cada um marca a sua como feita." />

      <Card style={styles.card}>
        <Text variant="bodyStrong">Entrar com um código</Text>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Input value={code} onChangeText={(v) => setCode(v.toUpperCase())} placeholder="Ex.: K7Q2MP" autoCapitalize="characters" maxLength={6} accessibilityLabel="Código da turma" />
          </View>
          <Button label="Entrar" size="md" onPress={() => run('join')} loading={busy === 'join'} disabled={code.trim().length !== 6} />
        </View>
        <Text variant="bodyStrong">Ou criar uma turma</Text>
        <View style={styles.row}>
          <Chip label="Com colegas" icon="user" selected={groupKind === 'colaborativa'} onPress={() => setGroupKind('colaborativa')} />
          <Chip label="Sou professor" icon="school" selected={groupKind === 'aula'} onPress={() => setGroupKind('aula')} />
        </View>
        <Text variant="small" tone="muted">
          {groupKind === 'aula' ? 'Só você publica atividades. Quem entrar pelo código é aluno.' : 'Todos cadastram prazos para a turma inteira.'}
        </Text>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Input value={name} onChangeText={setName} placeholder="Ex.: ADS 3º período" maxLength={60} accessibilityLabel="Nome da nova turma" />
          </View>
          <Button label="Criar" size="md" variant="secondary" onPress={() => run('create')} loading={busy === 'create'} disabled={name.trim().length < 2} />
        </View>
        {error ? <Text variant="small" tone="danger" accessibilityLiveRegion="polite">{error}</Text> : null}
      </Card>

      {groups.map((group) => {
        const owner = group.owner_id === user?.id;
        const canPost = canPostInGroup(group);
        const role = roleLabel(group);
        const upcoming = tasks.filter((t) => t.source === 'group' && t.group_id === group.id && !t.done).slice(0, 5);
        return (
          <Card key={group.id} style={styles.card}>
            <View style={styles.groupHead}>
              <View style={{ flex: 1 }}>
                <Text variant="heading">{group.name}</Text>
                <Text variant="small" tone="muted">Código <Text variant="small" weight="semibold" style={{ letterSpacing: 2 }}>{group.code}</Text>{role ? ` · ${role}` : owner ? ' · você criou' : ''}</Text>
                {isClassGroup(group) && <Text variant="small" tone="secondary">Turma de aula{canPost ? '' : ': as atividades são publicadas pelo professor'}</Text>}
              </View>
              <Button label="Convidar" icon="user" size="md" variant="secondary" onPress={() => invite(group.name, group.code)} />
            </View>
            {upcoming.length === 0 ? <Text variant="small" tone="secondary">Nenhum prazo pendente nesta turma.</Text> : upcoming.map((t) => (
              <View key={t.id} style={styles.taskRow}>
                <Icon name={t.kind === 'prova' ? 'school' : 'calendar'} size={14} color={colors.textMuted} />
                <Text variant="small" style={{ flex: 1 }} numberOfLines={1}>{t.title}</Text>
                {t.kind !== 'tarefa' && <KindBadge kind={t.kind} />}
                <Text variant="small" tone="muted" numeric>{relativeDateLabel(t.due_date)}</Text>
              </View>
            ))}
            <View style={styles.row}>
              {canPost ? (
                <Button label={isClassGroup(group) ? 'Publicar atividade' : 'Adicionar prazo'} icon="add" size="md" onPress={() => router.push({ pathname: '/task/new', params: { groupId: group.id } })} style={{ flex: 1 }} />
              ) : <View style={{ flex: 1 }} />}
              <Button label={owner ? 'Excluir' : 'Sair'} size="md" variant="ghost" onPress={() => confirmLeave(group.id, group.name, owner)} />
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  taskRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 28 },
});
