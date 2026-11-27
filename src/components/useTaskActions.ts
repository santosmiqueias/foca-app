import * as Haptics from 'expo-haptics';
import { useCallback } from 'react';
import { Platform } from 'react-native';
import { todayISO } from '@/lib/dates';
import type { Task } from '@/lib/types';
import { useData } from '@/providers/DataProvider';
import { useUndo } from '@/providers/UndoProvider';

/** Concluir, adiar e excluir com feedback (haptic + aviso com "Desfazer"). */
export function useTaskActions() {
  const { toggleTask, updateTask, deleteTask, restoreTask } = useData();
  const { show } = useUndo();
  const offline = useCallback(() => show('Não foi possível salvar. Verifique sua conexão.', { tone: 'error' }), [show]);

  const toggle = useCallback((task: Task) => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    toggleTask(task.id)
      .then(() => show(task.done ? 'Tarefa reaberta.' : 'Tarefa concluída.', { onUndo: () => { toggleTask(task.id, task.done).catch(offline); } }))
      .catch(offline);
  }, [toggleTask, show, offline]);

  const postpone = useCallback((task: Task) => {
    const previous = task.due_date;
    if (Platform.OS !== 'web') Haptics.selectionAsync();
    updateTask(task.id, { due_date: todayISO(1) })
      .then(() => show('Adiada para amanhã.', { onUndo: () => { updateTask(task.id, { due_date: previous }).catch(offline); } }))
      .catch(offline);
  }, [updateTask, show, offline]);

  const remove = useCallback((task: Task) => {
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    deleteTask(task.id)
      .then((removed) => show('Tarefa excluída.', { onUndo: removed ? () => { restoreTask(removed).catch(offline); } : undefined }))
      .catch(offline);
  }, [deleteTask, restoreTask, show, offline]);

  return { toggle, postpone, remove };
}
