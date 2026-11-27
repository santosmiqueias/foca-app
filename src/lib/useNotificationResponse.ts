import * as Notifications from 'expo-notifications';

/** Última notificação tocada pelo usuário (celular). Na web, ver useNotificationResponse.web.ts. */
export function useNotificationResponse() {
  return Notifications.useLastNotificationResponse();
}
