import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { TaskForm } from '@/components/TaskForm';
import { canEditGroupTask } from '@/lib/groups';
import { Button, Text } from '@/components/ui';
import { useAuth } from '@/providers/AuthProvider';
import { useData } from '@/providers/DataProvider';
import { useUndo } from '@/providers/UndoProvider';
import { spacing, useAppTheme } from '@/theme';

export default function EditTask() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const { tasks, groups, updateTask, deleteTask, restoreTask } = useData();
  const { show } = useUndo();
  const task = tasks.find((item) => item.id === id);

  if (!task) {
    return (
      <View style={[styles.missing, { backgroundColor: colors.background }]}>
        <Text variant="heading">Essa tarefa não existe mais.</Text>
        <Button label="Voltar" variant="secondary" onPress={() => router.back()} />
      </View>
    );
  }

  const shared = task.source === 'group';
  // Mesma regra do banco: autor ou dono, e só se ainda puder publicar (turma de aula: professor).
  const readOnly = shared && !canEditGroupTask(task, groups.find((g) => g.id === task.group_id), user?.id);

  return (
    <TaskForm
      title={shared ? 'Prazo da turma' : 'Editar'}
      submitLabel="Salvar alterações"
      initial={task}
      taskId={task.id}
      groupId={task.group_id}
      groupName={task.group_name}
      readOnly={readOnly}
      onSubmit={async (input) => {
        await updateTask(task.id, input);
        show('Alterações salvas.');
      }}
      onDelete={async () => {
        router.back();
        try {
          const removed = await deleteTask(task.id);
          show('Tarefa excluída.', { onUndo: removed ? () => { restoreTask(removed).catch(() => undefined); } : undefined });
        } catch {
          show('Não foi possível excluir. Tente de novo.', { tone: 'error' });
        }
      }}
    />
  );
}

const styles = StyleSheet.create({
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.xl },
});
