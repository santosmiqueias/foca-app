import { TaskForm } from '@/components/TaskForm';
import { kindLabels, shortDateLabel } from '@/lib/dates';
import { useData } from '@/providers/DataProvider';
import { useUndo } from '@/providers/UndoProvider';

export default function NewTask() {
  const { addTask } = useData();
  const { show } = useUndo();
  return (
    <TaskForm
      title="Nova tarefa"
      submitLabel="Salvar"
      onSubmit={async (input) => {
        await addTask(input);
        show(`${kindLabels[input.kind]} salva para ${shortDateLabel(input.due_date).toLowerCase()}.`);
      }}
    />
  );
}
