import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { fromISODate, kindLabels } from './dates';
import type { Task } from './types';

const MAP_KEY = 'studyflow:reminders';
const REMINDER_HOUR = 9;

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

async function readMap(): Promise<Record<string, string[]>> {
  try {
    return JSON.parse((await AsyncStorage.getItem(MAP_KEY)) ?? '{}');
  } catch {
    return {};
  }
}

async function writeMap(map: Record<string, string[]>) {
  await AsyncStorage.setItem(MAP_KEY, JSON.stringify(map));
}

export async function ensureNotificationPermission() {
  if (Platform.OS === 'web') return false;
  if (Platform.OS === 'android') {
    // eslint-disable-next-line import/namespace -- AndroidImportance é reexportado via `export *` (falso positivo do plugin)
    await Notifications.setNotificationChannelAsync('lembretes', { name: 'Lembretes de prazos', importance: Notifications.AndroidImportance.HIGH });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

export async function cancelReminders(taskId: string) {
  if (Platform.OS === 'web') return;
  const map = await readMap();
  await Promise.all((map[taskId] ?? []).map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined)));
  delete map[taskId];
  await writeMap(map);
}

/** Agenda lembretes às 9h da véspera e às 9h do dia da entrega (só os que ainda estão no futuro). */
export async function scheduleReminders(task: Task) {
  if (Platform.OS === 'web') return;
  await cancelReminders(task.id);
  if (!task.remind || task.done) return;
  if (!(await ensureNotificationPermission())) return;

  const due = fromISODate(task.due_date);
  const label = kindLabels[task.kind];
  const moments = [
    { date: new Date(due.getFullYear(), due.getMonth(), due.getDate() - 1, REMINDER_HOUR), body: `${label} amanhã: ${task.title}` },
    { date: new Date(due.getFullYear(), due.getMonth(), due.getDate(), REMINDER_HOUR), body: `${label} hoje: ${task.title}` },
  ].filter((moment) => moment.date.getTime() > Date.now());

  const ids: string[] = [];
  for (const moment of moments) {
    const id = await Notifications.scheduleNotificationAsync({
      content: { title: task.kind === 'prova' ? '📚 Hora de revisar' : '⏰ Prazo chegando', body: moment.body, data: { taskId: task.id } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: moment.date, channelId: 'lembretes' },
    });
    ids.push(id);
  }
  const map = await readMap();
  map[task.id] = ids;
  await writeMap(map);
}

export async function cancelAllReminders() {
  if (Platform.OS === 'web') return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  await AsyncStorage.removeItem(MAP_KEY);
}
