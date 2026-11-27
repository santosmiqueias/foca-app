import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState, type ReactNode } from 'react';
import { Alert, Linking, Modal, Platform, Pressable, Share, StyleSheet, Switch, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { Button, Card, Chip, Icon, Input, Text, type IconName } from '@/components/ui';
import { deleteAccount, signOut } from '@/lib/auth';
import { ensureNotificationPermission, notificationStatus } from '@/lib/notifications';
import { useAuth } from '@/providers/AuthProvider';
import { useData } from '@/providers/DataProvider';
import { useSettings, type ThemePreference } from '@/providers/SettingsProvider';
import { useUndo } from '@/providers/UndoProvider';
import { radius, spacing, touchTarget, useAppTheme } from '@/theme';

const providerLabels: Record<string, string> = { google: 'Google', email: 'E-mail' };
const SITE = 'https://santosmiqueias.github.io/foca-app';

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
  const data = useData();
  const { settings, update, updateName } = useSettings();
  const { show } = useUndo();
  const [editingName, setEditingName] = useState(false);
  const [name, setName] = useState(displayName);
  const [permission, setPermission] = useState<string>('unsupported');
  const [deleting, setDeleting] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { notificationStatus().then(setPermission).catch(() => undefined); }, []);

  const provider = providerLabels[(user?.app_metadata?.provider as string) ?? 'email'] ?? 'E-mail';
  const initials = displayName.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || '?';
  const totalDone = data.tasks.filter((task) => task.done).length;

  async function saveName() {
    if (name.trim().length < 2) return;
    try {
      await updateName(name);
      setEditingName(false);
      show('Nome atualizado.');
    } catch {
      show('Não foi possível salvar agora. Verifique a conexão.', { tone: 'error' });
    }
  }

  async function enableNotifications() {
    if (permission === 'denied') {
      if (await confirm('Notificações desativadas', 'Para receber lembretes, permita as notificações nos ajustes do aparelho.', 'Abrir ajustes')) Linking.openSettings();
      return;
    }
    await ensureNotificationPermission();
    setPermission(await notificationStatus());
    update({ notificationsExplained: true });
  }

  async function exportData() {
    const payload = JSON.stringify({ exportedAt: new Date().toISOString(), account: { email: user?.email, name: displayName }, tasks: data.tasks.filter((t) => t.source !== 'group'), focusSessions: data.sessions, subjects: data.subjects, studyBlocks: data.blocks, settings }, null, 2);
    if (Platform.OS === 'web') {
      const url = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `foca-dados-${data.today}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } else {
      await Share.share({ title: 'Meus dados do Foca', message: payload }).catch(() => undefined);
    }
  }

  async function handleSignOut() {
    if (data.pendingCount > 0 && !(await confirm('Há mudanças não sincronizadas', `${data.pendingCount} ${data.pendingCount === 1 ? 'mudança ainda não foi enviada' : 'mudanças ainda não foram enviadas'}. Se sair agora, elas se perdem.`, 'Sair mesmo assim', true))) return;
    if (await confirm('Sair da conta?', 'Seus dados continuam salvos na nuvem.', 'Sair')) await signOut();
  }

  async function handleDelete() {
    setBusy(true);
    try {
      await deleteAccount();
    } catch {
      show('Não foi possível excluir agora. Tente novamente.', { tone: 'error' });
      setBusy(false);
    }
  }

  const permissionLabel = { granted: 'Ligados', denied: 'Bloqueados nos ajustes', undetermined: 'Desligados', unsupported: 'Só no app de celular' }[permission] ?? '';

  return (
    <Screen>
      <Text variant="hero" accessibilityRole="header">Perfil</Text>

      <Card style={styles.identity}>
        <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
          <Text variant="title" tone="onPrimary">{initials}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          {editingName ? (
            <View style={styles.row}>
              <View style={{ flex: 1 }}><Input value={name} onChangeText={setName} autoFocus maxLength={60} returnKeyType="done" onSubmitEditing={saveName} accessibilityLabel="Seu nome" /></View>
              <Button label="Salvar" size="md" onPress={saveName} />
            </View>
          ) : (
            <Pressable onPress={() => { setName(displayName); setEditingName(true); }} accessibilityRole="button" accessibilityLabel="Editar nome" style={styles.nameRow}>
              <Text variant="heading" numberOfLines={1} style={{ flexShrink: 1 }}>{displayName || 'Estudante'}</Text>
              <Icon name="edit" size={14} color={colors.textMuted} />
            </Pressable>
          )}
          <Text variant="small" tone="secondary" numberOfLines={1}>{user?.email}</Text>
          <Text variant="caption" tone="muted">CONECTADO COM {provider.toUpperCase()}</Text>
        </View>
      </Card>

      <View style={styles.statsRow}>
        <MiniStat icon="checkCircle" value={totalDone} label="concluídas" />
        <MiniStat icon="fire" value={data.stats.streak} label="dias seguidos" />
        <MiniStat icon="trophy" value={data.stats.doneThisWeek} label="esta semana" />
      </View>

      <Section title="Organização">
        <LinkRow icon="school" label="Matérias" detail={`${data.subjects.length} cadastradas`} onPress={() => router.push('/subjects')} />
        <LinkRow icon="user" label="Turmas" detail={data.groups.length ? `${data.groups.length} ${data.groups.length === 1 ? 'turma' : 'turmas'}` : 'Compartilhe prazos com a turma'} onPress={() => router.push('/groups')} />
        <LinkRow icon="calendar" label="Resumo da semana" detail="O que você fez e o que vem por aí" onPress={() => router.push('/weekly')} />
      </Section>

      <Section title="Lembretes">
        <View style={styles.settingRow}>
          <Icon name="bell" size={20} color={colors.text} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">Notificações</Text>
            <Text variant="small" tone="secondary">{permissionLabel}</Text>
          </View>
          {permission !== 'granted' && permission !== 'unsupported' && <Button label="Ativar" size="md" variant="secondary" onPress={enableNotifications} />}
        </View>
        <ChoiceRow label="Horário dos lembretes" options={[7, 9, 12, 18, 20].map((h) => ({ label: `${h}h`, value: h }))} value={settings.reminderHour} onChange={(v) => update({ reminderHour: v })} />
        <ChoiceRow label="Aviso extra antes de provas" options={[{ label: 'Não', value: 0 }, { label: '2 dias', value: 2 }, { label: '3 dias', value: 3 }, { label: '7 dias', value: 7 }]} value={settings.examLeadDays} onChange={(v) => update({ examLeadDays: v })} />
        <ChoiceRow label="Ritual da manhã (3 prioridades)" options={[{ label: 'Desligado', value: -1 }, { label: '7h', value: 7 }, { label: '8h', value: 8 }, { label: '9h', value: 9 }]} value={settings.ritualHour ?? -1} onChange={(v) => update({ ritualHour: v < 0 ? null : v })} />
        <SwitchRow label="Resumo de domingo" detail="Às 19h, o que vem na semana" value={settings.weeklyReview} onChange={(v) => update({ weeklyReview: v })} />
        <SwitchRow label="Plano de revisão automático" detail="Ao criar uma prova, sugerir blocos de estudo" value={settings.revisionPlans} onChange={(v) => update({ revisionPlans: v })} />
      </Section>

      <Section title="Foco">
        <ChoiceRow label="Duração padrão" options={[15, 25, 50].map((m) => ({ label: `${m} min`, value: m }))} value={settings.focusMinutes} onChange={(v) => update({ focusMinutes: v })} />
        <ChoiceRow label="Meta diária" options={[25, 50, 100, 150].map((m) => ({ label: `${m} min`, value: m }))} value={settings.dailyGoalMinutes} onChange={(v) => update({ dailyGoalMinutes: v })} />
      </Section>

      <Section title="Aparência">
        <ChoiceRow<ThemePreference> label="Tema" options={[{ label: 'Automático', value: 'system' }, { label: 'Claro', value: 'light' }, { label: 'Escuro', value: 'dark' }]} value={settings.theme} onChange={(v) => update({ theme: v })} />
      </Section>

      <Section title="Seus dados">
        <View style={styles.settingRow}>
          <Icon name={data.pendingCount ? 'cloudOff' : 'checkCircle'} size={20} color={data.pendingCount ? colors.warning : colors.success} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">{data.pendingCount ? `${data.pendingCount} ${data.pendingCount === 1 ? 'mudança' : 'mudanças'} na fila` : 'Tudo sincronizado'}</Text>
            <Text variant="small" tone="secondary">{data.pendingCount ? 'Serão enviadas quando houver internet.' : 'Suas tarefas estão salvas na nuvem e no aparelho.'}</Text>
          </View>
          {data.pendingCount > 0 && <Button label="Sincronizar" size="md" variant="secondary" onPress={() => data.refresh()} loading={data.syncing} />}
        </View>
        <LinkRow icon="note" label="Exportar meus dados" detail="Arquivo JSON com tarefas, foco e matérias" onPress={exportData} />
        <LinkRow icon="lock" label="Política de Privacidade" detail="Como tratamos seus dados (LGPD)" onPress={() => WebBrowser.openBrowserAsync(`${SITE}/privacidade.html`)} />
        <LinkRow icon="mail" label="Ajuda e sugestões" detail="Fale com a gente" onPress={() => WebBrowser.openBrowserAsync('https://github.com/santosmiqueias/foca-app/issues')} />
      </Section>

      <View style={styles.group}>
        <Button label="Sair da conta" icon="logout" variant="outline" onPress={handleSignOut} />
        <Button label="Excluir minha conta" icon="trash" variant="danger" onPress={() => { setConfirmText(''); setDeleting(true); }} />
      </View>

      <Text variant="caption" tone="muted" center style={{ letterSpacing: 0 }}>Foca • versão {Constants.expoConfig?.version ?? '1.0.0'}</Text>

      <Modal visible={deleting} transparent animationType="fade" onRequestClose={() => setDeleting(false)}>
        <View style={styles.backdrop}>
          <Card style={styles.dialog}>
            <Text variant="heading" accessibilityRole="header">Excluir conta permanentemente</Text>
            <Text tone="secondary">Isso apaga sua conta, tarefas, histórico de foco, matérias e turmas que você criou. Não dá para desfazer. Se quiser, exporte seus dados antes.</Text>
            <Input label='Digite "EXCLUIR" para confirmar' value={confirmText} onChangeText={setConfirmText} autoCapitalize="characters" accessibilityLabel="Confirmação de exclusão" />
            <Button label="Excluir tudo" variant="danger" icon="trash" onPress={handleDelete} loading={busy} disabled={confirmText.trim() !== 'EXCLUIR'} />
            <Button label="Cancelar" variant="ghost" size="md" onPress={() => setDeleting(false)} disabled={busy} />
          </Card>
        </View>
      </Modal>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="smallStrong" weight="semibold" tone="secondary" accessibilityRole="header">{title}</Text>
      <Card style={styles.sectionCard}>{children}</Card>
    </View>
  );
}

function MiniStat({ icon, value, label }: { icon: IconName; value: number; label: string }) {
  const { colors } = useAppTheme();
  return (
    <Card style={styles.mini}>
      <Icon name={icon} size={18} color={colors.textSecondary} />
      <Text variant="title" numeric>{value}</Text>
      <Text variant="small" tone="secondary" center>{label}</Text>
    </Card>
  );
}

function LinkRow({ icon, label, detail, onPress }: { icon: IconName; label: string; detail: string; onPress: () => void }) {
  const { colors } = useAppTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={detail}
      style={({ pressed }) => [styles.settingRow, { opacity: pressed ? 0.7 : 1 }]}>
      <Icon name={icon} size={20} color={colors.text} />
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{label}</Text>
        <Text variant="small" tone="secondary">{detail}</Text>
      </View>
      <Icon name="chevron" size={14} color={colors.textMuted} />
    </Pressable>
  );
}

function ChoiceRow<T extends string | number>({ label, options, value, onChange }: { label: string; options: { label: string; value: T }[]; value: T; onChange: (value: T) => void }) {
  return (
    <View style={styles.choice}>
      <Text variant="bodyStrong">{label}</Text>
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((option) => <Chip key={String(option.value)} label={option.label} selected={value === option.value} onPress={() => onChange(option.value)} />)}
      </View>
    </View>
  );
}

function SwitchRow({ label, detail, value, onChange }: { label: string; detail: string; value: boolean; onChange: (value: boolean) => void }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.settingRow}>
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{label}</Text>
        <Text variant="small" tone="secondary">{detail}</Text>
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.primary, false: colors.border }} accessibilityLabel={label} />
    </View>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  avatar: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: touchTarget - 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  statsRow: { flexDirection: 'row', gap: spacing.sm },
  mini: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: spacing.md },
  section: { gap: spacing.sm },
  sectionCard: { gap: spacing.lg },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: touchTarget },
  choice: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  group: { gap: spacing.md },
  backdrop: { flex: 1, justifyContent: 'center', padding: spacing.xl, backgroundColor: 'rgba(0,0,0,0.5)' },
  dialog: { gap: spacing.md, maxWidth: 480, width: '100%', alignSelf: 'center', borderRadius: radius.xl },
});
