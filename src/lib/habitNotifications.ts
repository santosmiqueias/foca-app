import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { buildHabitPlan, type Habit, type HabitLog, type PlannedHabitReminder } from './habits';

const CHANNEL = 'lembretes';
// Prefixos próprios: a reconciliação dos prazos (prefixo "foca:") não mexe nestes, e vice-versa.
const PREFIX = 'habito:';
const SNOOZE_PREFIX = 'habito-adiado:';

/** Categoria com os botões da notificação (sem ":" nem "-" no identificador, exigência do iOS). */
export const HABIT_CATEGORY = 'habito';
export const HABIT_DONE_ACTION = 'feito';
export const HABIT_SNOOZE_ACTION = 'adiar';
export const SNOOZE_MINUTES = 15;

let categoryReady: Promise<unknown> | null = null;

/** Registra os botões "Feito" e "Adiar 15 min". O app abre ao tocar, para registrar com segurança. */
function ensureHabitCategory() {
  categoryReady ??= Notifications.setNotificationCategoryAsync(HABIT_CATEGORY, [
    { identifier: HABIT_DONE_ACTION, buttonTitle: 'Feito', options: { opensAppToForeground: true } },
    { identifier: HABIT_SNOOZE_ACTION, buttonTitle: `Adiar ${SNOOZE_MINUTES} min`, options: { opensAppToForeground: true } },
  ]).catch(() => { categoryReady = null; });
  return categoryReady;
}

async function canSchedule() {
  if (Platform.OS === 'web') return false;
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return false;
  if (Platform.OS === 'android') {
    // eslint-disable-next-line import/namespace -- AndroidImportance é reexportado via `export *` (falso positivo do plugin)
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Lembretes de prazos', importance: Notifications.AndroidImportance.HIGH });
  }
  await ensureHabitCategory();
  return true;
}

function content(habit: Pick<Habit, 'id' | 'title'>, body: string, fingerprint?: string): Notifications.NotificationContentInput {
  return { title: habit.title, body, categoryIdentifier: HABIT_CATEGORY, data: { kind: 'habit', habitId: habit.id, fp: fingerprint ?? null } };
}

/**
 * Deixa os lembretes de hábitos agendados iguais ao plano: cancela o que mudou ou já foi feito, agenda o que falta.
 * Idempotente: pode rodar a cada mudança e sempre que o app volta para a frente.
 */
export async function reconcileHabitReminders(input: { habits: Habit[]; log: HabitLog }) {
  if (!(await canSchedule())) return;
  const plan = buildHabitPlan({ ...input, now: new Date() });
  const desired = new Map<string, PlannedHabitReminder>(plan.map((item) => [PREFIX + item.key, item]));
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();

  for (const request of scheduled) {
    if (!request.identifier.startsWith(PREFIX)) continue;
    const wanted = desired.get(request.identifier);
    const fingerprint = (request.content.data as { fp?: string } | undefined)?.fp;
    if (!wanted || wanted.fingerprint !== fingerprint) {
      await Notifications.cancelScheduledNotificationAsync(request.identifier).catch(() => undefined);
    } else {
      desired.delete(request.identifier);
    }
  }

  for (const [identifier, item] of desired) {
    await Notifications.scheduleNotificationAsync({
      identifier,
      content: content({ id: item.habitId, title: item.title }, item.body, item.fingerprint),
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: item.date, channelId: CHANNEL },
    }).catch(() => undefined);
  }
}

/** Lembra de novo daqui a 15 minutos (substitui um adiamento anterior do mesmo hábito). */
export async function snoozeHabitReminder(habit: Pick<Habit, 'id' | 'title'>) {
  if (!(await canSchedule())) return;
  await Notifications.scheduleNotificationAsync({
    identifier: SNOOZE_PREFIX + habit.id,
    content: content(habit, 'Lembrete adiado. Já deu para fazer?'),
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: SNOOZE_MINUTES * 60, channelId: CHANNEL },
  }).catch(() => undefined);
}

export async function cancelHabitSnooze(habitId: string) {
  if (Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(SNOOZE_PREFIX + habitId).catch(() => undefined);
}
