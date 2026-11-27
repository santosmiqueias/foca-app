import { useLocalSearchParams } from 'expo-router';
import { TaskForm } from '@/components/TaskForm';
import { kindLabels, relativeDateLabel } from '@/lib/dates';
import { track } from '@/lib/monitoring';
import { useData } from '@/providers/DataProvider';
import { useSettings } from '@/providers/SettingsProvider';
import { useUndo } from '@/providers/UndoProvider';

export default function NewTask() {
  const { groupId } = useLocalSearchParams<{ groupId?: string }>();
  const { addTask, createPlan, groups } = useData();
  const { settings } = useSettings();
  const { show } = useUndo();
  const group = groups.find((g) => g.id === groupId);
  return (
    <TaskForm
      title={group ? `Prazo da turma` : 'Nova tarefa'}
      submitLabel="Salvar"
      groupId={groupId}
      groupName={group?.name}
      onSubmit={async (input, options) => {
        const task = await addTask(input, options);
        track('task_created', { kind: input.kind, source: 'form', has_time: !!input.due_time, shared: !!options.groupId });
        const when = relativeDateLabel(input.due_date).toLowerCase();
        if (input.kind === 'prova' && !options.groupId && settings.revisionPlans) {
          const blocks = await createPlan(task.id);
          if (blocks.length) return show(`Prova salva para ${when}, com ${blocks.length} blocos de revisão.`);
        }
        show(`${kindLabels[input.kind]} salva para ${when}.`);
      }}
    />
  );
}
