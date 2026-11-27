import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { buildReminderPlan, type PlannedReminder } from './reminderPlan';
import type { StudyBlock, Task } from './types';
import type { Settings } from '@/providers/SettingsProvider';

export { buildReminderPlan };

const CHANNEL = 'lembretes';
const PREFIX = 'foca:'; // só reconciliamos notificações nossas (o timer do foco usa outro identificador)

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

export async function notificationStatus(): Promise<'granted' | 'denied' | 'undetermined' | 'unsupported'> {
  if (Platform.OS === 'web') return 'unsupported';
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return 'granted';
  return current.canAskAgain ? 'undetermined' : 'denied';
}

export async function ensureNotificationPermission() {
  if (Platform.OS === 'web') return false;
  if (Platform.OS === 'android') {
    // eslint-disable-next-line import/namespace -- AndroidImportance é reexportado via `export *` (falso positivo do plugin)
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Lembretes de prazos', importance: Notifications.AndroidImportance.HIGH });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/**
 * Deixa os lembretes agendados iguais ao plano calculado a partir das tarefas:
 * cancela o que não existe mais ou mudou, agenda o que falta. Idempotente: pode rodar a cada sincronização,
 * em qualquer aparelho (inclusive tarefas criadas na web ou em outro celular).
 */
export async function reconcileReminders(input: { tasks: Task[]; blocks: StudyBlock[]; settings: Settings; name: string }) {
  if (Platform.OS === 'web') return;
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return;
  if (Platform.OS === 'android') {
    // eslint-disable-next-line import/namespace -- ver acima
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Lembretes de prazos', importance: Notifications.AndroidImportance.HIGH });
  }

  const plan = buildReminderPlan({ ...input, now: new Date() });
  const desired = new Map<string, PlannedReminder>(plan.map((item) => [PREFIX + item.key, item]));
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();

  for (const request of scheduled) {
    if (!request.identifier.startsWith(PREFIX)) continue;
    const wanted = desired.get(request.identifier);
    const fingerprint = (request.content.data as { fp?: string } | undefined)?.fp;
    if (!wanted || wanted.fingerprint !== fingerprint) {
      await Notifications.cancelScheduledNotificationAsync(request.identifier).catch(() => undefined);
    } else {
      desired.delete(request.identifier); // já está certo
    }
  }

  for (const [identifier, item] of desired) {
    await Notifications.scheduleNotificationAsync({
      identifier,
      content: { title: item.title, body: item.body, data: { fp: item.fingerprint, taskId: item.taskId ?? null, kind: item.kind } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: item.date, channelId: CHANNEL },
    }).catch(() => undefined);
  }
}

export async function cancelAllReminders() {
  if (Platform.OS === 'web') return;
  await Notifications.cancelAllScheduledNotificationsAsync();
}

/** Aviso de fim do ciclo do Pomodoro (identificador próprio, fora da reconciliação). */
export async function scheduleFocusEnd(date: Date, mode: 'foco' | 'pausa') {
  if (Platform.OS === 'web') return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  await Notifications.scheduleNotificationAsync({
    identifier: 'focus-timer',
    content: {
      title: mode === 'foco' ? 'Ciclo de foco concluído' : 'Fim da pausa',
      body: mode === 'foco' ? 'Respire, levante e beba água. Você mereceu a pausa.' : 'Vamos voltar aos estudos?',
      data: { kind: 'focus' },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
  }).catch(() => undefined);
}

export async function cancelFocusEnd() {
  if (Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync('focus-timer').catch(() => undefined);
}
