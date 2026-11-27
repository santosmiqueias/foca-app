import { useState } from 'react';
import { Alert, Linking, Platform, StyleSheet, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { Button, Card, Icon, Text, type IconName } from '@/components/ui';
import { deleteAccount, signOut } from '@/lib/auth';
import { ensureNotificationPermission } from '@/lib/notifications';
import { useAuth } from '@/providers/AuthProvider';
import { useData } from '@/providers/DataProvider';
import { useUndo } from '@/providers/UndoProvider';
import { spacing, useAppTheme } from '@/theme';

const providerLabels: Record<string, string> = { google: 'Google', apple: 'Apple', email: 'E-mail' };

function confirm(title: string, message: string, action: string, destructive = false): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
      { text: action, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ]);
  });
}

export default function Profile() {
  const { colors } = useAppTheme();
  const { user, displayName } = useAuth();
  const { tasks, stats } = useData();
  const { show } = useUndo();
  const [busy, setBusy] = useState(false);
  const provider = providerLabels[(user?.app_metadata?.provider as string) ?? 'email'] ?? 'E-mail';
  const initials = displayName.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || '?';
  const totalDone = tasks.filter((task) => task.done).length;

  async function enableNotifications() {
    const granted = await ensureNotificationPermission();
    if (granted) show('Lembretes ativados. Avisamos na véspera e no dia às 9h.');
    else if (Platform.OS !== 'web') {
      const open = await confirm('Notificações desativadas', 'Para receber lembretes, permita as notificações nos ajustes do aparelho.', 'Abrir ajustes');
      if (open) Linking.openSettings();
    }
  }

  async function handleSignOut() {
    if (await confirm('Sair da conta?', 'Seus dados continuam salvos na nuvem.', 'Sair')) await signOut();
  }

  async function handleDelete() {
    const ok = await confirm('Excluir conta?', 'Isso apaga permanentemente sua conta, tarefas e histórico de foco. Não dá para desfazer.', 'Excluir', true);
    if (!ok) return;
    setBusy(true);
    try {
      await deleteAccount();
    } catch {
      show('Não foi possível excluir agora. Tente novamente.', { tone: 'error' });
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Text variant="hero">Perfil</Text>

      <Card style={styles.identity}>
        <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
          <Text variant="title" tone="onPrimary">{initials}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="heading" numberOfLines={1}>{displayName || 'Estudante'}</Text>
          <Text variant="small" tone="secondary" numberOfLines={1}>{user?.email}</Text>
          <Text variant="caption" tone="muted">CONECTADO COM {provider.toUpperCase()}</Text>
        </View>
      </Card>

      <View style={styles.statsRow}>
        <MiniStat icon="checkCircle" color={colors.success} value={totalDone} label="concluídas" />
        <MiniStat icon="fire" color={colors.focus} value={stats.streak} label="dias seguidos" />
        <MiniStat icon="trophy" color={colors.warning} value={stats.doneThisWeek} label="esta semana" />
      </View>

      <Card style={styles.group}>
        <Row icon="bell" label="Lembretes de prazos" detail="Véspera e dia da entrega, às 9h" onPress={enableNotifications} />
      </Card>

      <View style={styles.group}>
        <Button label="Sair da conta" icon="logout" variant="outline" onPress={handleSignOut} />
        <Button label="Excluir minha conta" icon="trash" variant="danger" onPress={handleDelete} loading={busy} />
      </View>

      <Text variant="caption" tone="muted" center style={{ letterSpacing: 0 }}>StudyFlow • versão 1.0.0</Text>
    </Screen>
  );
}

function MiniStat({ icon, color, value, label }: { icon: IconName; color: string; value: number; label: string }) {
  return (
    <Card style={styles.mini}>
      <Icon name={icon} size={18} color={color} />
      <Text variant="title">{value}</Text>
      <Text variant="small" tone="secondary" center>{label}</Text>
    </Card>
  );
}

function Row({ icon, label, detail, onPress }: { icon: IconName; label: string; detail: string; onPress: () => void }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.row}>
      <Icon name={icon} size={20} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{label}</Text>
        <Text variant="small" tone="secondary">{detail}</Text>
      </View>
      <Button label="Ativar" size="md" variant="secondary" onPress={onPress} />
    </View>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  avatar: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  statsRow: { flexDirection: 'row', gap: spacing.sm },
  mini: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: spacing.md },
  group: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
