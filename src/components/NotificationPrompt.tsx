import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { ensureNotificationPermission, notificationStatus } from '@/lib/notifications';
import { useSettings } from '@/providers/SettingsProvider';
import { radius, spacing, useAppTheme } from '@/theme';
import { Button, Icon, Text } from './ui';

/** Pede a permissão de notificação com contexto (depois da primeira tarefa), nunca de surpresa. */
export function NotificationPrompt({ hasTasks }: { hasTasks: boolean }) {
  const { colors } = useAppTheme();
  const { settings, update } = useSettings();
  const [status, setStatus] = useState<string>('granted');

  useEffect(() => {
    notificationStatus().then(setStatus).catch(() => setStatus('unsupported'));
  }, []);

  if (Platform.OS === 'web' || !hasTasks || settings.notificationsExplained || status !== 'undetermined') return null;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]} accessibilityRole="alert">
      <View style={[styles.icon, { backgroundColor: colors.surfaceAlt }]}>
        <Icon name="bell" size={18} color={colors.text} />
      </View>
      <View style={{ flex: 1, gap: spacing.sm }}>
        <Text variant="bodyStrong">Quer ser avisado antes dos prazos?</Text>
        <Text variant="small" tone="secondary">Mandamos um lembrete às {settings.reminderHour}h da véspera e do dia. Nada de spam.</Text>
        <View style={styles.row}>
          <Button label="Ativar lembretes" size="md" onPress={async () => { await ensureNotificationPermission(); setStatus(await notificationStatus()); update({ notificationsExplained: true }); }} />
          <Button label="Agora não" size="md" variant="ghost" onPress={() => update({ notificationsExplained: true })} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1 },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
