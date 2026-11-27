import * as Haptics from 'expo-haptics';
import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { kindLabels, parseQuickAdd, relativeDateLabel } from '@/lib/dates';
import { useData } from '@/providers/DataProvider';
import { useUndo } from '@/providers/UndoProvider';
import { fonts, motion, radius, spacing, tabular, touchTarget, useAppTheme } from '@/theme';
import { KindBadge } from './KindBadge';
import { Icon, Text } from './ui';

export interface QuickAddHandle {
  /** Preenche o campo com um exemplo e foca nele. */
  fill: (text: string) => void;
}

const examples = ['prova de cálculo sexta', 'lista 3 amanhã', 'trabalho de BD 15/12'];

/** Uma linha só: "prova de cálculo sexta" vira uma prova para sexta-feira. É a ação principal da tela. */
export const QuickAdd = forwardRef<QuickAddHandle>(function QuickAdd(_props, ref) {
  const { colors, shadows } = useAppTheme();
  const { addTask } = useData();
  const { show } = useUndo();
  const inputRef = useRef<TextInputInstance>(null);
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const [saving, setSaving] = useState(false);
  const parsed = useMemo(() => (text.trim().length > 1 ? parseQuickAdd(text) : null), [text]);
  const ready = !!parsed?.title && !saving;

  useImperativeHandle(ref, () => ({
    fill: (value: string) => {
      setText(value);
      inputRef.current?.focus();
    },
  }));

  async function submit() {
    if (!parsed?.title || saving) return;
    setSaving(true);
    try {
      await addTask({ title: parsed.title, kind: parsed.kind, due_date: parsed.due_date, subject: null, remind: true, notes: null });
      setText('');
      Keyboard.dismiss();
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      show(`${kindLabels[parsed.kind]} criada para ${relativeDateLabel(parsed.due_date).toLowerCase()}.`);
    } catch {
      show('Não foi possível salvar. Verifique sua conexão.', { tone: 'error' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: focused || parsed ? colors.primary : colors.border }, shadows.sm]}>
      <View style={styles.inputRow}>
        <TextInput
          ref={inputRef}
          value={text}
          onChangeText={setText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="O que você precisa fazer?"
          placeholderTextColor={colors.textMuted}
          style={[styles.input, { color: colors.text }]}
          returnKeyType="done"
          onSubmitEditing={submit}
          maxLength={160}
          accessibilityLabel="Criar tarefa rápida"
          accessibilityHint="Escreva o que precisa fazer e quando, por exemplo: prova de cálculo sexta"
        />
        <Pressable
          onPress={submit}
          disabled={!ready}
          accessibilityRole="button"
          accessibilityLabel="Adicionar tarefa"
          accessibilityState={{ disabled: !ready, busy: saving }}
          style={({ pressed }) => [styles.send, { backgroundColor: ready ? (pressed ? colors.primaryPressed : colors.primary) : colors.surfaceAlt }]}>
          {saving ? <ActivityIndicator color={colors.onPrimary} size="small" /> : <Icon name="send" size={18} color={ready ? colors.onPrimary : colors.textMuted} />}
        </Pressable>
      </View>

      {parsed?.title ? (
        <Animated.View key="preview" entering={FadeIn.duration(motion.fast)} exiting={FadeOut.duration(motion.fast)} style={styles.preview}
          accessibilityLiveRegion="polite" accessibilityLabel={`Entendi: ${kindLabels[parsed.kind]} para ${relativeDateLabel(parsed.due_date)}, com lembrete`}>
          <KindBadge kind={parsed.kind} />
          <View style={[styles.pill, { backgroundColor: colors.surfaceAlt }]}>
            <Icon name="calendar" size={12} color={colors.textSecondary} />
            <Text variant="caption" style={[{ color: colors.textSecondary }, tabular]}>{relativeDateLabel(parsed.due_date)}</Text>
          </View>
          <View style={[styles.pill, { backgroundColor: colors.surfaceAlt }]}>
            <Icon name="bell" size={12} color={colors.textSecondary} />
            <Text variant="caption" style={{ color: colors.textSecondary }}>Lembrete</Text>
          </View>
        </Animated.View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.examples}>
          <Text variant="caption" tone="muted">Experimente:</Text>
          {examples.map((example) => (
            <Pressable key={example} onPress={() => { setText(example); inputRef.current?.focus(); }} hitSlop={{ top: 8, bottom: 8 }}
              accessibilityRole="button" accessibilityLabel={`Usar exemplo: ${example}`}
              style={({ pressed }) => [styles.example, { borderColor: colors.border, backgroundColor: pressed ? colors.surfaceAlt : 'transparent' }]}>
              <Text variant="caption" tone="secondary">{example}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  card: { borderWidth: 1.5, borderRadius: radius.lg, padding: spacing.sm, paddingLeft: spacing.lg, gap: spacing.sm },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: { flex: 1, fontSize: 17, fontFamily: fonts.medium, minHeight: touchTarget, paddingVertical: spacing.sm, ...(Platform.OS === 'web' ? { outlineStyle: 'none' as never } : null) },
  send: { width: touchTarget, height: touchTarget, borderRadius: touchTarget / 2, alignItems: 'center', justifyContent: 'center' },
  preview: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, paddingBottom: spacing.xs },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  examples: { alignItems: 'center', gap: spacing.sm, paddingBottom: spacing.xs, paddingRight: spacing.sm },
  example: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
});
