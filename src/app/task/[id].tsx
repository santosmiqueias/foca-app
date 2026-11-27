import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { TaskForm } from '@/components/TaskForm';
import { Button, Text } from '@/components/ui';
import { useData } from '@/providers/DataProvider';
import { useUndo } from '@/providers/UndoProvider';
import { spacing, useAppTheme } from '@/theme';

export default function EditTask() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const { tasks, updateTask, deleteTask, restoreTask } = useData();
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

  return (
    <TaskForm
      title="Editar"
      submitLabel="Salvar alterações"
      initial={task}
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
          show('Não foi possível excluir. Verifique sua conexão.', { tone: 'error' });
        }
      }}
    />
  );
}

const styles = StyleSheet.create({
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.xl },
});
