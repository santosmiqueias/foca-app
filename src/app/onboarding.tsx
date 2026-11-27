import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Chip, Icon, Input, Text } from '@/components/ui';
import { track } from '@/lib/monitoring';
import { ensureNotificationPermission } from '@/lib/notifications';
import { useAuth } from '@/providers/AuthProvider';
import { useData } from '@/providers/DataProvider';
import { useSettings } from '@/providers/SettingsProvider';
import { radius, spacing, useAppTheme } from '@/theme';

const suggestions = ['Cálculo', 'Física', 'Programação', 'Banco de Dados', 'Estatística', 'Português', 'Matemática', 'História', 'Biologia', 'Química', 'Inglês', 'Direito'];
const hours = [7, 9, 12, 18, 20];

/** Primeiro uso em 3 passos curtos (tudo pode ser pulado e mudado depois no Perfil). */
export default function Onboarding() {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { displayName, user } = useAuth();
  const { settings, update, updateName } = useSettings();
  const { subjects, addSubject } = useData();
  const [step, setStep] = useState(0);
  const looksLikeEmail = !!user?.email && displayName === user.email.split('@')[0];
  const [name, setName] = useState(looksLikeEmail ? '' : displayName);
  const [picked, setPicked] = useState<string[]>(subjects.map((s) => s.name));
  const [custom, setCustom] = useState('');
  const [reminderHour, setReminderHour] = useState(settings.reminderHour);
  const [ritual, setRitual] = useState(settings.ritualHour !== null);
  const [focusMinutes, setFocusMinutes] = useState(settings.focusMinutes);
  const [saving, setSaving] = useState(false);

  function toggleSubject(subject: string) {
    setPicked((list) => (list.includes(subject) ? list.filter((s) => s !== subject) : [...list, subject]));
  }

  function addCustom() {
    const clean = custom.trim();
    if (clean.length < 2) return;
    if (!picked.includes(clean)) setPicked([...picked, clean]);
    setCustom('');
  }

  async function finish(askNotifications: boolean) {
    setSaving(true);
    try {
      if (name.trim() && name.trim() !== displayName) await updateName(name.trim()).catch(() => undefined);
      for (const subject of picked) await addSubject(subject);
      let explained = settings.notificationsExplained;
      if (askNotifications) {
        await ensureNotificationPermission();
        explained = true;
      }
      track('onboarding_done', { subjects: picked.length, ritual, reminder_hour: reminderHour });
      await update({ reminderHour, ritualHour: ritual ? Math.min(reminderHour, 8) : null, focusMinutes, onboarded: true, notificationsExplained: explained });
    } finally {
      setSaving(false);
    }
  }

  const steps = ['Você', 'Matérias', 'Rotina'];

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[styles.wrap, { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl }]} keyboardShouldPersistTaps="handled">
        <View style={styles.progress} accessibilityLabel={`Passo ${step + 1} de 3: ${steps[step]}`}>
          {steps.map((label, index) => (
            <View key={label} style={[styles.bar, { backgroundColor: index <= step ? colors.primary : colors.border }]} />
          ))}
        </View>

        {step === 0 && (
          <View style={styles.block}>
            <Text variant="caption" tone="muted">PASSO 1 DE 3</Text>
            <Text variant="title" accessibilityRole="header">Como quer ser chamado?</Text>
            <Text tone="secondary">Usamos seu nome na saudação e nos lembretes.</Text>
            <Input label="Nome" icon="user" value={name} onChangeText={setName} placeholder="Seu primeiro nome" autoFocus autoComplete="name" returnKeyType="next" onSubmitEditing={() => setStep(1)} maxLength={60} />
            <Button label="Continuar" onPress={() => setStep(1)} />
          </View>
        )}

        {step === 1 && (
          <View style={styles.block}>
            <Text variant="caption" tone="muted">PASSO 2 DE 3</Text>
            <Text variant="title" accessibilityRole="header">Quais matérias você tem?</Text>
            <Text tone="secondary">Elas ganham cor e o app reconhece quando você digita “prova de cálculo”.</Text>
            <View style={styles.chips}>
              {Array.from(new Set([...suggestions, ...picked])).map((subject) => (
                <Chip key={subject} label={subject} selected={picked.includes(subject)} onPress={() => toggleSubject(subject)} icon={picked.includes(subject) ? 'check' : undefined} />
              ))}
            </View>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Input value={custom} onChangeText={setCustom} placeholder="Outra matéria" returnKeyType="done" onSubmitEditing={addCustom} maxLength={60} accessibilityLabel="Adicionar outra matéria" />
              </View>
              <Button label="Adicionar" variant="secondary" size="md" onPress={addCustom} disabled={custom.trim().length < 2} />
            </View>
            <Button label={picked.length ? `Continuar com ${picked.length}` : 'Pular por enquanto'} onPress={() => setStep(2)} />
            <Button label="Voltar" variant="ghost" size="md" onPress={() => setStep(0)} />
          </View>
        )}

        {step === 2 && (
          <View style={styles.block}>
            <Text variant="caption" tone="muted">PASSO 3 DE 3</Text>
            <Text variant="title" accessibilityRole="header">Como é sua rotina?</Text>

            <Text variant="smallStrong" weight="semibold">Horário dos lembretes de prazo</Text>
            <View style={styles.chips}>
              {hours.map((hour) => <Chip key={hour} label={`${hour}h`} selected={reminderHour === hour} onPress={() => setReminderHour(hour)} />)}
            </View>

            <Text variant="smallStrong" weight="semibold">Sessão de foco padrão</Text>
            <View style={styles.chips}>
              {[15, 25, 50].map((m) => <Chip key={m} label={`${m} min`} selected={focusMinutes === m} onPress={() => setFocusMinutes(m)} color={colors.focus} />)}
            </View>

            <View style={[styles.ritual, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Icon name="today" size={20} color={colors.text} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">Ritual da manhã</Text>
                <Text variant="small" tone="secondary">Um aviso de manhã para escolher suas 3 prioridades em 30 segundos.</Text>
              </View>
              <Chip label={ritual ? 'Ligado' : 'Desligado'} selected={ritual} onPress={() => setRitual(!ritual)} />
            </View>

            {Platform.OS !== 'web' ? (
              <>
                <Text variant="small" tone="secondary">Para avisar na hora certa, o Foca precisa enviar notificações. Você pode mudar isso quando quiser.</Text>
                <Button label="Ativar lembretes e começar" icon="bell" onPress={() => finish(true)} loading={saving} />
                <Button label="Começar sem lembretes" variant="ghost" size="md" onPress={() => finish(false)} disabled={saving} />
              </>
            ) : (
              <>
                <Text variant="small" tone="secondary">Na versão web os lembretes por notificação ainda não funcionam. No app de celular, sim.</Text>
                <Button label="Começar" onPress={() => finish(false)} loading={saving} />
              </>
            )}
            <Button label="Voltar" variant="ghost" size="md" onPress={() => setStep(1)} disabled={saving} />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 1, paddingHorizontal: spacing.xl, gap: spacing.xl, width: '100%', maxWidth: 560, alignSelf: 'center' },
  progress: { flexDirection: 'row', gap: spacing.sm },
  bar: { flex: 1, height: 4, borderRadius: 2 },
  block: { gap: spacing.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  ritual: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: radius.md, borderWidth: 1 },
});
