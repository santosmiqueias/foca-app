import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fromISODate, kindLabels, shortDateLabel, toISODate, todayISO } from '@/lib/dates';
import { canPostInGroup } from '@/lib/groups';
import type { TaskInput, TaskKind } from '@/lib/types';
import { useData } from '@/providers/DataProvider';
import { useSettings } from '@/providers/SettingsProvider';
import { useUndo } from '@/providers/UndoProvider';
import { radius, spacing, useAppTheme } from '@/theme';
import { Button, Chip, Icon, Input, Text } from './ui';

interface Props {
  initial?: TaskInput;
  submitLabel: string;
  onSubmit: (input: TaskInput, options: { groupId?: string }) => Promise<void>;
  onDelete?: () => void;
  title: string;
  /** Tarefa existente (para mostrar o plano de revisão). */
  taskId?: string;
  /** Turma pré-selecionada (vinda da tela de Turmas) ou turma do prazo compartilhado. */
  groupId?: string;
  /** Prazo de turma criado por outra pessoa: só leitura. */
  readOnly?: boolean;
  groupName?: string;
}

const times = ['08:00', '10:00', '14:00', '19:00'];

const kinds: TaskKind[] = ['tarefa', 'prova', 'trabalho'];
const quickDates = [
  { label: 'Hoje', offset: 0 },
  { label: 'Amanhã', offset: 1 },
  { label: 'Em 3 dias', offset: 3 },
  { label: 'Em 1 semana', offset: 7 },
];

export function TaskForm({ initial, submitLabel, onSubmit, onDelete, title: screenTitle, taskId, groupId: presetGroup, readOnly, groupName }: Props) {
  const { colors, dark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { tasks, subjects: subjectList, groups, blocks, createPlan, removePlan } = useData();
  const [dueTime, setDueTime] = useState<string | null>(initial?.due_time ?? null);
  const [timeText, setTimeText] = useState(initial?.due_time ?? '');
  const [groupId, setGroupId] = useState<string | undefined>(presetGroup);
  // Em turma de aula, só o professor publica: o aluno não vê a turma como opção.
  const postableGroups = groups.filter(canPostInGroup);
  const { settings } = useSettings();
  const { show } = useUndo();
  const plan = taskId ? blocks.filter((b) => b.task_id === taskId).sort((a, b) => a.day.localeCompare(b.day)) : [];
  const [title, setTitle] = useState(initial?.title ?? '');
  const [kind, setKind] = useState<TaskKind>(initial?.kind ?? 'tarefa');
  const [subject, setSubject] = useState(initial?.subject ?? '');
  const [dueDate, setDueDate] = useState(initial?.due_date ?? todayISO(1));
  const [remind, setRemind] = useState(initial?.remind ?? true);
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [showIOSPicker, setShowIOSPicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const subjects = useMemo(() => {
    const all = Array.from(new Set([...subjectList.map((s) => s.name), ...(tasks.map((task) => task.subject).filter(Boolean) as string[])]));
    const term = subject.trim().toLowerCase();
    return all.filter((item) => item.toLowerCase() !== term && (!term || item.toLowerCase().includes(term))).slice(0, 6);
  }, [tasks, subjectList, subject]);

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
      await onSubmit({ title: title.trim(), kind, subject: subject.trim() || null, due_date: dueDate, due_time: dueTime, remind, notes: notes.trim() || null }, { groupId });
      router.back();
    } catch {
      setError('Não foi possível salvar. Verifique sua conexão e tente de novo.');
      setSaving(false);
    }
  }

  function applyTimeText(value: string) {
    setTimeText(value);
    const match = value.match(/^(\d{1,2})[:h]?(\d{2})?$/);
    if (!value.trim()) setDueTime(null);
    else if (match && Number(match[1]) <= 23 && Number(match[2] ?? 0) <= 59) setDueTime(`${match[1].padStart(2, '0')}:${match[2] ?? '00'}`);
  }

  function openTimePicker() {
    const [h, m] = (dueTime ?? '14:00').split(':').map(Number);
    const base = new Date(2026, 0, 1, h, m);
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({ value: base, mode: 'time', is24Hour: true, onValueChange: (_e, date) => { if (date) setDueTime(`${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`); } });
    } else {
      setShowTimePicker(!showTimePicker);
    }
  }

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
        {(groupName || readOnly) && (
          <View style={[styles.banner, { backgroundColor: colors.surfaceAlt }]}>
            <Icon name="user" size={16} color={colors.textSecondary} />
            <Text variant="small" tone="secondary" style={{ flex: 1 }}>
              {readOnly ? `Prazo da turma ${groupName ?? ''}. Só quem criou pode editar; você marca como feito no seu app.` : `Prazo compartilhado com a turma ${groupName}.`}
            </Text>
          </View>
        )}
        <Input label="O que precisa fazer?" value={title} onChangeText={(value) => { setTitle(value); setError(''); }}
          placeholder="Ex.: Lista de exercícios 3" autoFocus={!initial} maxLength={120} returnKeyType="done" error={error} />

        <View style={styles.block}>
          <Text variant="caption" tone="secondary">TIPO</Text>
          <View style={styles.row}>
            {kinds.map((item) => (
              <Chip key={item} label={kindLabels[item]} selected={kind === item} onPress={() => setKind(item)}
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
              <Icon name="calendar" size={18} color={colors.text} />
              <Text variant="bodyStrong" style={{ flex: 1 }}>
                {fromISODate(dueDate).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
              </Text>
              <Text variant="small" weight="semibold">Alterar</Text>
            </Pressable>
          ) : (
            <Text variant="small" tone="secondary">Data: {fromISODate(dueDate).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
          )}
          {showIOSPicker && Platform.OS === 'ios' && (
            <DateTimePicker value={fromISODate(dueDate)} mode="date" display="inline" locale="pt-BR" themeVariant={dark ? 'dark' : 'light'}
              accentColor={colors.primary} onValueChange={(_event, date) => setDueDate(toISODate(date))} />
          )}
        </View>

        <View style={styles.block}>
          <Text variant="caption" tone="secondary">HORÁRIO (OPCIONAL)</Text>
          <View style={styles.row}>
            <Chip label="Sem horário" selected={!dueTime} onPress={() => { setDueTime(null); setTimeText(''); }} />
            {times.map((t) => <Chip key={t} label={t.replace(':00', 'h')} selected={dueTime === t} onPress={() => { setDueTime(t); setTimeText(t); }} />)}
          </View>
          {Platform.OS === 'web' ? (
            <Input value={timeText} onChangeText={applyTimeText} placeholder="Outro horário, ex.: 13:30" maxLength={5} accessibilityLabel="Horário da entrega" />
          ) : (
            <Pressable onPress={openTimePicker} accessibilityRole="button" accessibilityLabel={`Horário: ${dueTime ?? 'nenhum'}. Toque para escolher`}
              style={[styles.dateButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Icon name="clock" size={18} color={colors.text} />
              <Text variant="bodyStrong" style={{ flex: 1 }} numeric>{dueTime ?? 'Escolher horário'}</Text>
              <Text variant="small" weight="semibold">Alterar</Text>
            </Pressable>
          )}
          {showTimePicker && Platform.OS === 'ios' && (
            <DateTimePicker value={new Date(2026, 0, 1, ...((dueTime ?? '14:00').split(':').map(Number) as [number, number]))} mode="time" display="spinner" locale="pt-BR"
              themeVariant={dark ? 'dark' : 'light'} onValueChange={(_e, date) => setDueTime(`${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`)} />
          )}
        </View>

        {!taskId && postableGroups.length > 0 && (
          <View style={styles.block}>
            <Text variant="caption" tone="secondary">COMPARTILHAR COM A TURMA</Text>
            <View style={styles.row}>
              <Chip label="Só eu" selected={!groupId} onPress={() => setGroupId(undefined)} />
              {postableGroups.map((g) => <Chip key={g.id} label={g.name} icon="user" selected={groupId === g.id} onPress={() => setGroupId(g.id)} />)}
            </View>
          </View>
        )}

        <View style={[styles.switchRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Icon name="bell" size={18} color={colors.text} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">Lembrar de mim</Text>
            <Text variant="small" tone="secondary" numeric>
              Véspera e dia às {settings.reminderHour}h{dueTime ? ', e 1h antes' : ''}{kind === 'prova' && settings.examLeadDays > 1 ? `; ${settings.examLeadDays} dias antes` : ''}
            </Text>
          </View>
          <Switch value={remind} onValueChange={setRemind} trackColor={{ true: colors.primary, false: colors.border }} accessibilityLabel="Lembrar de mim" />
        </View>

        <Input label="Anotações (opcional)" icon="note" value={notes} onChangeText={setNotes} placeholder="Capítulos, link do material…"
          multiline maxLength={500} style={{ minHeight: 80, textAlignVertical: 'top' }} />

        {taskId && kind === 'prova' && !readOnly && !groupName && (
          <View style={[styles.planCard, { backgroundColor: colors.focusSoft }]}>
            <Text variant="bodyStrong" style={{ color: colors.text }}>Plano de revisão</Text>
            {plan.length ? (
              <>
                <Text variant="small" style={{ color: colors.onFocusSoft }} numeric>
                  {plan.map((b) => `${b.done ? '✓ ' : ''}${fromISODate(b.day).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit' })}`).join(' · ')}
                </Text>
                <Button label="Remover plano" variant="ghost" size="md" onPress={() => { removePlan(taskId); show('Plano de revisão removido.'); }} />
              </>
            ) : (
              <>
                <Text variant="small" style={{ color: colors.onFocusSoft }}>Blocos de {settings.focusMinutes} min nos dias antes da prova, que aparecem em Hoje e iniciam o foco.</Text>
                <Button label="Criar plano de revisão" variant="focus" size="md" icon="focus" onPress={async () => { const created = await createPlan(taskId); show(created.length ? `${created.length} blocos de revisão criados.` : 'A prova já está muito perto para um plano.'); }} />
              </>
            )}
          </View>
        )}

        {!readOnly && <Button label={submitLabel} icon="check" onPress={submit} loading={saving} />}
        {onDelete && !readOnly && <Button label="Excluir" icon="trash" variant="danger" onPress={onDelete} />}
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
  banner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md },
  planCard: { gap: spacing.sm, padding: spacing.lg, borderRadius: radius.lg },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 1, borderRadius: radius.md, padding: spacing.lg },
});
