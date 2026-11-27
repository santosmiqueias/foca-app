import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fromISODate, kindLabels, shortDateLabel, toISODate, todayISO } from '@/lib/dates';
import type { TaskInput, TaskKind } from '@/lib/types';
import { useData } from '@/providers/DataProvider';
import { radius, spacing, useAppTheme } from '@/theme';
import { Button, Chip, Icon, Input, Text } from './ui';

interface Props {
  initial?: TaskInput;
  submitLabel: string;
  onSubmit: (input: TaskInput) => Promise<void>;
  onDelete?: () => void;
  title: string;
}

const kinds: TaskKind[] = ['tarefa', 'prova', 'trabalho'];
const quickDates = [
  { label: 'Hoje', offset: 0 },
  { label: 'Amanhã', offset: 1 },
  { label: 'Em 3 dias', offset: 3 },
  { label: 'Em 1 semana', offset: 7 },
];

export function TaskForm({ initial, submitLabel, onSubmit, onDelete, title: screenTitle }: Props) {
  const { colors, dark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { tasks } = useData();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [kind, setKind] = useState<TaskKind>(initial?.kind ?? 'tarefa');
  const [subject, setSubject] = useState(initial?.subject ?? '');
  const [dueDate, setDueDate] = useState(initial?.due_date ?? todayISO(1));
  const [remind, setRemind] = useState(initial?.remind ?? true);
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [showIOSPicker, setShowIOSPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const subjects = useMemo(() => {
    const all = Array.from(new Set(tasks.map((task) => task.subject).filter(Boolean) as string[]));
    const term = subject.trim().toLowerCase();
    return all.filter((item) => item.toLowerCase() !== term && (!term || item.toLowerCase().includes(term))).slice(0, 6);
  }, [tasks, subject]);

  function openPicker() {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: fromISODate(dueDate),
        mode: 'date',
        onValueChange: (_event, date) => { if (date) setDueDate(toISODate(date)); },
      });
    } else {
      setShowIOSPicker(!showIOSPicker);
    }
  }

  async function submit() {
    if (!title.trim()) return setError('Dê um nome para a tarefa.');
    setSaving(true);
    setError('');
    try {
      await onSubmit({ title: title.trim(), kind, subject: subject.trim() || null, due_date: dueDate, remind, notes: notes.trim() || null });
      router.back();
    } catch {
      setError('Não foi possível salvar. Verifique sua conexão e tente de novo.');
      setSaving(false);
    }
  }

  const kindColor = (item: TaskKind) => ({ prova: colors.danger, trabalho: colors.info, tarefa: colors.primary }[item]);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.top, { borderColor: colors.border, paddingTop: Platform.OS === 'android' ? insets.top + spacing.md : spacing.lg }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Fechar">
          <Icon name="close" size={22} color={colors.textSecondary} />
        </Pressable>
        <Text variant="heading">{screenTitle}</Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + spacing.xxl }]} keyboardShouldPersistTaps="handled">
        <Input label="O que precisa fazer?" value={title} onChangeText={(value) => { setTitle(value); setError(''); }}
          placeholder="Ex.: Lista de exercícios 3" autoFocus={!initial} maxLength={120} returnKeyType="done" error={error} />

        <View style={styles.block}>
          <Text variant="caption" tone="secondary">TIPO</Text>
          <View style={styles.row}>
            {kinds.map((item) => (
              <Chip key={item} label={kindLabels[item]} color={kindColor(item)} selected={kind === item} onPress={() => setKind(item)}
                icon={item === 'prova' ? 'school' : item === 'trabalho' ? 'note' : 'tasks'} />
            ))}
          </View>
        </View>

        <View style={styles.block}>
          <Input label="Matéria (opcional)" icon="school" value={subject} onChangeText={setSubject} placeholder="Ex.: Cálculo I" maxLength={60} />
          {subjects.length > 0 && (
            <View style={styles.row}>
              {subjects.map((item) => <Chip key={item} label={item} onPress={() => setSubject(item)} />)}
            </View>
          )}
        </View>

        <View style={styles.block}>
          <Text variant="caption" tone="secondary">QUANDO</Text>
          <View style={styles.row}>
            {quickDates.map((item) => {
              const value = todayISO(item.offset);
              return <Chip key={item.label} label={item.label} selected={dueDate === value} onPress={() => setDueDate(value)} />;
            })}
          </View>
          {Platform.OS !== 'web' ? (
            <Pressable onPress={openPicker} accessibilityRole="button" accessibilityLabel={`Data: ${shortDateLabel(dueDate)}. Toque para escolher outra`}
              style={[styles.dateButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Icon name="calendar" size={18} color={colors.primary} />
              <Text variant="bodyStrong" style={{ flex: 1 }}>
                {fromISODate(dueDate).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
              </Text>
              <Text variant="small" tone="primary" style={{ fontWeight: '700' }}>Alterar</Text>
            </Pressable>
          ) : (
            <Text variant="small" tone="secondary">Data: {fromISODate(dueDate).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
          )}
          {showIOSPicker && Platform.OS === 'ios' && (
            <DateTimePicker value={fromISODate(dueDate)} mode="date" display="inline" locale="pt-BR" themeVariant={dark ? 'dark' : 'light'}
              accentColor={colors.primary} onValueChange={(_event, date) => setDueDate(toISODate(date))} />
          )}
        </View>

        <View style={[styles.switchRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Icon name="bell" size={18} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">Lembrar de mim</Text>
            <Text variant="small" tone="secondary">Na véspera e no dia, às 9h</Text>
          </View>
          <Switch value={remind} onValueChange={setRemind} trackColor={{ true: colors.primary, false: colors.border }} accessibilityLabel="Lembrar de mim" />
        </View>

        <Input label="Anotações (opcional)" icon="note" value={notes} onChangeText={setNotes} placeholder="Capítulos, link do material…"
          multiline maxLength={500} style={{ minHeight: 80, textAlignVertical: 'top' }} />

        <Button label={submitLabel} icon="check" onPress={submit} loading={saving} />
        {onDelete && <Button label="Excluir" icon="trash" variant="danger" onPress={onDelete} />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.xl, paddingBottom: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth },
  body: { padding: spacing.xl, gap: spacing.xl, width: '100%', maxWidth: 640, alignSelf: 'center' },
  block: { gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  dateButton: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 1, borderRadius: radius.md, padding: spacing.lg },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 1, borderRadius: radius.md, padding: spacing.lg },
});
