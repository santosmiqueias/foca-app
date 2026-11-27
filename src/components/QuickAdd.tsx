import * as Haptics from 'expo-haptics';
import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { kindLabels, parseQuickAdd, relativeDateLabel, todayISO } from '@/lib/dates';
import { track } from '@/lib/monitoring';
import type { TaskKind } from '@/lib/types';
import { useData } from '@/providers/DataProvider';
import { useSettings } from '@/providers/SettingsProvider';
import { useUndo } from '@/providers/UndoProvider';
import { fonts, motion, radius, spacing, tabular, touchTarget, useAppTheme } from '@/theme';
import { KindBadge } from './KindBadge';
import { Icon, Text } from './ui';

export interface QuickAddHandle {
  /** Preenche o campo com um exemplo e foca nele. */
  fill: (text: string) => void;
}

const examples = ['prova de cálculo sexta às 14h', 'lista 3 de física amanhã', 'trabalho de BD dia 15'];
const kindsCycle: TaskKind[] = ['tarefa', 'prova', 'trabalho'];
const quickDates = [
  { label: 'Hoje', offset: 0 },
  { label: 'Amanhã', offset: 1 },
  { label: 'Em 3 dias', offset: 3 },
  { label: 'Em 1 semana', offset: 7 },
];

/** Uma linha só: "prova de cálculo sexta às 14h" vira uma prova de Cálculo para sexta, 14h. É a ação principal da tela. */
export const QuickAdd = forwardRef<QuickAddHandle>(function QuickAdd(_props, ref) {
  const { colors, shadows } = useAppTheme();
  const { addTask, subjects, tasks, createPlan, removePlan } = useData();
  const { settings } = useSettings();
  const { show } = useUndo();
  const inputRef = useRef<TextInputInstance>(null);
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const [saving, setSaving] = useState(false);
  const [kindOverride, setKindOverride] = useState<TaskKind | null>(null);
  const [dateOverride, setDateOverride] = useState<string | null>(null);
  const [pickingDate, setPickingDate] = useState(false);

  const knownSubjects = useMemo(
    () => Array.from(new Set([...subjects.map((s) => s.name), ...(tasks.map((t) => t.subject).filter(Boolean) as string[])])),
    [subjects, tasks]
  );
  const parsed = useMemo(() => (text.trim().length > 1 ? parseQuickAdd(text, { subjects: knownSubjects }) : null), [text, knownSubjects]);
  const kind = kindOverride ?? parsed?.kind ?? 'tarefa';
  const dueDate = dateOverride ?? parsed?.due_date ?? todayISO(1);
  const guessed = !!parsed?.dateGuessed && !dateOverride;
  const subjectColor = parsed?.subject ? subjects.find((s) => s.name.toLowerCase() === parsed.subject?.toLowerCase())?.color : undefined;
  const ready = !!parsed?.title && !saving;

  function reset() {
    setText('');
    setKindOverride(null);
    setDateOverride(null);
    setPickingDate(false);
  }

  useImperativeHandle(ref, () => ({
    fill: (value: string) => {
      reset();
      setText(value);
      inputRef.current?.focus();
    },
  }));

  async function submit() {
    if (!parsed?.title || saving) return;
    setSaving(true);
    try {
      const task = await addTask({ title: parsed.title, kind, due_date: dueDate, due_time: parsed.due_time, subject: parsed.subject, remind: true, notes: null });
      track('task_created', { kind, source: 'quickadd', parsed_date: !guessed, has_time: !!parsed.due_time, has_subject: !!parsed.subject });
      reset();
      Keyboard.dismiss();
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const when = `${relativeDateLabel(dueDate).toLowerCase()}${parsed.due_time ? ` às ${parsed.due_time}` : ''}`;
      if (kind === 'prova' && settings.revisionPlans) {
        const blocks = await createPlan(task.id);
        if (blocks.length) {
          show(`Prova criada para ${when}, com ${blocks.length} ${blocks.length === 1 ? 'bloco' : 'blocos'} de revisão.`, { onUndo: () => { removePlan(task.id); } });
          return;
        }
      }
      show(`${kindLabels[kind]} criada para ${when}.`);
    } catch {
      show('Não foi possível salvar. Tente de novo.', { tone: 'error' });
    } finally {
      setSaving(false);
    }
  }

  const pillStyle = [styles.pill, { backgroundColor: colors.surfaceAlt }];

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: focused || parsed ? colors.primary : colors.border }, shadows.sm]}>
      <View style={styles.inputRow}>
        <TextInput
          ref={inputRef}
          value={text}
          onChangeText={(value) => { setText(value); if (!value) reset(); }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="O que você precisa fazer?"
          placeholderTextColor={colors.textMuted}
          style={[styles.input, { color: colors.text }]}
          returnKeyType="done"
          onSubmitEditing={submit}
          maxLength={160}
          accessibilityLabel="Criar tarefa rápida"
          accessibilityHint="Escreva o que precisa fazer e quando, por exemplo: prova de cálculo sexta às 14h"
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
        <Animated.View key="preview" entering={FadeIn.duration(motion.fast)} exiting={FadeOut.duration(motion.fast)} style={styles.previewWrap}>
          <View style={styles.preview} accessibilityLiveRegion="polite">
            <Pressable onPress={() => setKindOverride(kindsCycle[(kindsCycle.indexOf(kind) + 1) % kindsCycle.length])} hitSlop={8}
              accessibilityRole="button" accessibilityLabel={`Tipo: ${kindLabels[kind]}. Toque para trocar`}>
              <KindBadge kind={kind} />
            </Pressable>
            <Pressable onPress={() => setPickingDate(!pickingDate)} hitSlop={8} accessibilityRole="button"
              accessibilityLabel={`Data: ${relativeDateLabel(dueDate)}${guessed ? ', palpite' : ''}. Toque para mudar`}
              style={[styles.pill, { backgroundColor: guessed ? colors.warningSoft : colors.surfaceAlt }]}>
              <Icon name="calendar" size={12} color={guessed ? colors.warning : colors.textSecondary} />
              <Text variant="caption" style={[{ color: guessed ? colors.warning : colors.textSecondary }, tabular]}>
                {relativeDateLabel(dueDate)}{parsed.due_time ? ` · ${parsed.due_time}` : ''}
              </Text>
              <Icon name="edit" size={10} color={guessed ? colors.warning : colors.textMuted} />
            </Pressable>
            {parsed.subject ? (
              <View style={pillStyle}>
                <View style={[styles.dot, { backgroundColor: subjectColor ?? colors.textMuted }]} />
                <Text variant="caption" style={{ color: colors.textSecondary }}>{parsed.subject}</Text>
              </View>
            ) : null}
            <View style={pillStyle}>
              <Icon name="bell" size={12} color={colors.textSecondary} />
              <Text variant="caption" style={{ color: colors.textSecondary }}>Lembrete</Text>
            </View>
          </View>
          {guessed && !pickingDate && (
            <Text variant="caption" style={{ color: colors.warning }}>Não encontrei uma data na frase. Usei amanhã — toque na data para mudar.</Text>
          )}
          {pickingDate && (
            <View style={styles.dates}>
              {quickDates.map((item) => {
                const value = todayISO(item.offset);
                const active = dueDate === value;
                return (
                  <Pressable key={item.label} onPress={() => { setDateOverride(value); setPickingDate(false); }} hitSlop={{ top: 6, bottom: 6 }}
                    accessibilityRole="button" accessibilityState={{ selected: active }} accessibilityLabel={`Mudar data para ${item.label.toLowerCase()}`}
                    style={[styles.dateChip, { borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primary : colors.surface }]}>
                    <Text variant="caption" style={{ color: active ? colors.onPrimary : colors.text }}>{item.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}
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
  previewWrap: { gap: spacing.sm, paddingBottom: spacing.xs, paddingRight: spacing.sm },
  preview: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  dot: { width: 7, height: 7, borderRadius: 4 },
  dates: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  dateChip: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 12, minHeight: 32, justifyContent: 'center' },
  examples: { alignItems: 'center', gap: spacing.sm, paddingBottom: spacing.xs, paddingRight: spacing.sm },
  example: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
});
