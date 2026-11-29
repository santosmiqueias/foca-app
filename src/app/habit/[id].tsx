import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Switch, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { StackHeader } from '@/components/StackHeader';
import { Button, Chip, Icon, Input, Text } from '@/components/ui';
import { ALL_DAYS, DAY_ORDER, describeDays, isValidTime, weekdayShort, WEEKDAYS, type HabitInput } from '@/lib/habits';
import { ensureNotificationPermission } from '@/lib/notifications';
import { useHabits } from '@/providers/HabitsProvider';
import { radius, spacing, useAppTheme } from '@/theme';

const quickTimes = ['06:00', '07:00', '12:00', '18:00', '20:00'];
const pad = (n: number) => String(n).padStart(2, '0');

/** Criar (id = "new") ou editar um hábito da rotina. */
export default function HabitScreen() {
  const { colors, dark } = useAppTheme();
  const params = useLocalSearchParams<{ id: string; title?: string; time?: string; days?: string }>();
  const { habits, addHabit, updateHabit, deleteHabit } = useHabits();
  const existing = params.id !== 'new' ? habits.find((h) => h.id === params.id) : undefined;
  const presetDays = params.days ? params.days.split(',').map(Number).filter((d) => d >= 0 && d <= 6) : ALL_DAYS;

  const [title, setTitle] = useState(existing?.title ?? params.title ?? '');
  const [time, setTime] = useState(existing?.time ?? (params.time && isValidTime(params.time) ? params.time : '07:00'));
  const [timeText, setTimeText] = useState(time);
  const [days, setDays] = useState<number[]>(existing?.days ?? presetDays);
  const [remind, setRemind] = useState(existing?.remind ?? true);
  const [showPicker, setShowPicker] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (params.id !== 'new' && !existing) {
    return (
      <Screen>
        <StackHeader title="Hábito não encontrado" modal />
        <Text tone="secondary">Ele pode ter sido removido.</Text>
      </Screen>
    );
  }

  function chooseTime(value: string) {
    setTime(value);
    setTimeText(value);
  }

  function applyTimeText(value: string) {
    setTimeText(value);
    const match = /^(\d{1,2})(?::?(\d{2}))?$/.exec(value.trim());
    if (!match) return;
    const candidate = `${match[1].padStart(2, '0')}:${match[2] ?? '00'}`;
    if (isValidTime(candidate)) setTime(candidate);
  }

  function openPicker() {
    const [h, m] = time.split(':').map(Number);
    const base = new Date(2026, 0, 1, h, m);
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({ value: base, mode: 'time', is24Hour: true, onValueChange: (_e, date) => { if (date) chooseTime(`${pad(date.getHours())}:${pad(date.getMinutes())}`); } });
    } else {
      setShowPicker(!showPicker);
    }
  }

  function toggleDay(day: number) {
    setDays((current) => (current.includes(day) ? current.filter((d) => d !== day) : [...current, day].sort()));
  }

  async function save() {
    if (title.trim().length < 2) { setError('Dê um nome ao hábito, ex.: Tomar o remédio.'); return; }
    if (days.length === 0) { setError('Escolha pelo menos um dia.'); return; }
    if (!isValidTime(time)) { setError('Horário inválido. Use o formato 07:30.'); return; }
    setSaving(true);
    const input: HabitInput = { title, time, days, remind };
    if (existing) await updateHabit(existing.id, input);
    else await addHabit(input);
    if (remind) await ensureNotificationPermission().catch(() => false);
    setSaving(false);
    router.back();
  }

  function confirmDelete() {
    if (!existing) return;
    const run = async () => { await deleteHabit(existing.id); router.back(); };
    if (Platform.OS === 'web') { if (window.confirm(`Remover "${existing.title}" da rotina?`)) void run(); return; }
    Alert.alert('Remover hábito?', `"${existing.title}" sai da sua rotina e os lembretes param.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Remover', style: 'destructive', onPress: () => void run() },
    ]);
  }

  return (
    <Screen>
      <StackHeader title={existing ? 'Editar hábito' : 'Novo hábito'} modal />

      <Input label="O que você quer lembrar?" value={title} onChangeText={(v) => { setTitle(v); setError(''); }}
        placeholder="Ex.: Tomar o remédio" maxLength={80} returnKeyType="done" autoFocus={!existing && !params.title} error={error || undefined} />

      <View style={styles.block}>
        <Text variant="caption" tone="secondary">HORÁRIO</Text>
        <View style={styles.row}>
          {quickTimes.map((t) => <Chip key={t} label={t.replace(':00', 'h')} selected={time === t} onPress={() => chooseTime(t)} />)}
        </View>
        {Platform.OS === 'web' ? (
          <Input value={timeText} onChangeText={applyTimeText} placeholder="Outro horário, ex.: 06:05" maxLength={5} accessibilityLabel="Horário do hábito" />
        ) : (
          <Pressable onPress={openPicker} accessibilityRole="button" accessibilityLabel={`Horário: ${time}. Toque para escolher`}
            style={[styles.timeButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Icon name="clock" size={18} color={colors.text} />
            <Text variant="bodyStrong" style={{ flex: 1 }} numeric>{time}</Text>
            <Text variant="small" weight="semibold">Alterar</Text>
          </Pressable>
        )}
        {showPicker && Platform.OS === 'ios' && (
          <DateTimePicker value={new Date(2026, 0, 1, ...(time.split(':').map(Number) as [number, number]))} mode="time" display="spinner" locale="pt-BR"
            themeVariant={dark ? 'dark' : 'light'} onValueChange={(_e, date) => chooseTime(`${pad(date.getHours())}:${pad(date.getMinutes())}`)} />
        )}
      </View>

      <View style={styles.block}>
        <Text variant="caption" tone="secondary">DIAS · {describeDays(days).toUpperCase()}</Text>
        <View style={styles.row}>
          <Chip label="Todo dia" selected={days.length === 7} onPress={() => { setDays(ALL_DAYS); setError(''); }} />
          <Chip label="Seg a sex" selected={describeDays(days) === 'Seg a sex'} onPress={() => { setDays(WEEKDAYS); setError(''); }} />
        </View>
        <View style={styles.row}>
          {DAY_ORDER.map((d) => <Chip key={d} label={weekdayShort[d]} selected={days.includes(d)} onPress={() => { toggleDay(d); setError(''); }} />)}
        </View>
      </View>

      <View style={[styles.switchRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="bodyStrong">Me lembrar no horário</Text>
          <Text variant="small" tone="muted">{'Um aviso só, com os botões “Feito” e “Adiar 15 min”.'}</Text>
        </View>
        <Switch value={remind} onValueChange={setRemind} accessibilityLabel="Me lembrar no horário" />
      </View>

      <View style={styles.actions}>
        <Button label={existing ? 'Salvar' : 'Adicionar à rotina'} icon="check" onPress={save} loading={saving} />
        {existing && <Button label="Remover hábito" icon="trash" variant="danger" onPress={confirmDelete} />}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  timeButton: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52, paddingHorizontal: spacing.lg, borderRadius: radius.md, borderWidth: 1 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: radius.md, borderWidth: 1 },
  actions: { gap: spacing.sm },
});
