import { StyleSheet, View } from 'react-native';
import type { Task } from '@/lib/types';
import { useData } from '@/providers/DataProvider';
import { useUndo } from '@/providers/UndoProvider';
import { spacing } from '@/theme';
import { TaskRow } from './TaskRow';
import { Text } from './ui';

interface Props {
  title: string;
  tasks: Task[];
  tone?: 'default' | 'danger';
  showDate?: boolean;
  hint?: string;
}

/** Bloco com título e lista de tarefas; concluir mostra um aviso com "Desfazer". */
export function TaskSection({ title, tasks, tone = 'default', showDate = true, hint }: Props) {
  const { toggleTask } = useData();
  const { show } = useUndo();
  if (tasks.length === 0) return null;

  function onToggle(task: Task) {
    toggleTask(task.id)
      .then(() => show(task.done ? 'Tarefa reaberta.' : 'Boa! Tarefa concluída. 🎉', { onUndo: () => toggleTask(task.id) }))
      .catch(() => show('Não foi possível atualizar. Verifique sua conexão.', { tone: 'error' }));
  }

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text variant="caption" tone={tone === 'danger' ? 'danger' : 'secondary'}>{title.toUpperCase()} · {tasks.length}</Text>
        {hint ? <Text variant="small" tone="muted">{hint}</Text> : null}
      </View>
      <View style={styles.list}>
        {tasks.map((task) => <TaskRow key={task.id} task={task} onToggle={onToggle} showDate={showDate} />)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  list: { gap: spacing.sm },
});
