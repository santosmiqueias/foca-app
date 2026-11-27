import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { ProgressRing } from '@/components/ProgressRing';
import { Screen } from '@/components/Screen';
import { Button, Card, Chip, Text } from '@/components/ui';
import { cancelFocusEnd, scheduleFocusEnd } from '@/lib/notifications';
import { minutesByDay, shiftDay } from '@/lib/stats';
import { useData } from '@/providers/DataProvider';
import { useSettings } from '@/providers/SettingsProvider';
import { useUndo } from '@/providers/UndoProvider';
import { fonts, spacing, useAppTheme } from '@/theme';

type Mode = 'foco' | 'pausa';
const STORAGE_KEY = 'foca:focus-timer';
const LONG_BREAK = 15;

interface TimerState {
  mode: Mode;
  minutes: number;
  endsAt: number | null; // relógio absoluto: continua certo em segundo plano e com o app fechado
  pausedLeft: number | null;
  taskId: string | null;
  blockId: string | null;
  cycles: number; // ciclos de foco concluídos (pausa longa a cada 4)
}

function format(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
  const s = Math.floor(totalSeconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export default function Focus() {
  const { colors } = useAppTheme();
  const params = useLocalSearchParams<{ taskId?: string; minutes?: string; blockId?: string }>();
  const { tasks, sessions, stats, today, logFocus, toggleTask, toggleBlock } = useData();
  const { settings } = useSettings();
  const { show } = useUndo();
  const [timer, setTimer] = useState<TimerState>({ mode: 'foco', minutes: settings.focusMinutes, endsAt: null, pausedLeft: null, taskId: null, blockId: null, cycles: 0 });
  const [now, setNow] = useState(() => Date.now());
  const [askDone, setAskDone] = useState<string | null>(null);
  const restored = useRef(false);

  const total = timer.minutes * 60;
  const running = timer.endsAt !== null;
  const left = running ? Math.max(0, Math.round((timer.endsAt! - now) / 1000)) : timer.pausedLeft ?? total;
  const pending = useMemo(() => tasks.filter((t) => !t.done).slice(0, 10), [tasks]);
  const selected = tasks.find((t) => t.id === timer.taskId);

  // Restaura um ciclo em andamento (inclusive depois de fechar o app).
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      restored.current = true;
      if (!raw) return;
      try { setTimer((t) => ({ ...t, ...(JSON.parse(raw) as TimerState) })); } catch { /* ignora */ }
    });
  }, []);

  useEffect(() => {
    if (restored.current) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(timer)).catch(() => undefined);
  }, [timer]);

  // Atalho vindo de Hoje (tarefa ou bloco de revisão): prepara o ciclo com aquela tarefa.
  useEffect(() => {
    if (!params.taskId || running) return;
    const minutes = Number(params.minutes) || settings.focusMinutes;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reage a uma navegação, não a um estado interno
    setTimer((t) => ({ ...t, mode: 'foco', minutes, pausedLeft: null, taskId: params.taskId ?? null, blockId: params.blockId ?? null }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.taskId, params.minutes, params.blockId]);

  const finish = useCallback(async (completed: boolean, elapsedSeconds: number) => {
    const current = timer;
    cancelFocusEnd();
    if (current.mode === 'foco') {
      const focused = Math.round(elapsedSeconds / 60);
      if (focused >= 1) {
        await logFocus(focused, current.taskId);
        if (completed && current.blockId) await toggleBlock(current.blockId);
        show(completed ? `Ciclo concluído! +${focused} min de foco.` : `Sessão salva: ${focused} min de foco.`);
        if (completed && current.taskId) setAskDone(current.taskId);
      }
      const cycles = completed ? current.cycles + 1 : current.cycles;
      const longBreak = completed && cycles % 4 === 0;
      setTimer({ ...current, mode: completed ? 'pausa' : 'foco', minutes: completed ? (longBreak ? LONG_BREAK : 5) : current.minutes, endsAt: null, pausedLeft: null, blockId: null, cycles });
    } else {
      if (completed) show('Pausa encerrada. Bora para mais um ciclo?');
      setTimer({ ...current, mode: 'foco', minutes: settings.focusMinutes, endsAt: null, pausedLeft: null });
    }
    if (completed && Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [timer, logFocus, toggleBlock, show, settings.focusMinutes]);

  const finishRef = useRef(finish);
  useEffect(() => { finishRef.current = finish; }, [finish]);

  useEffect(() => {
    if (timer.endsAt === null) return;
    const endsAt = timer.endsAt;
    const totalSeconds = timer.minutes * 60;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      if (current >= endsAt) finishRef.current(true, totalSeconds);
    };
    tick();
    const interval = setInterval(tick, 500);
    const sub = AppState.addEventListener('change', tick);
    return () => { clearInterval(interval); sub.remove(); };
  }, [timer.endsAt, timer.minutes]);

  function start() {
    const seconds = timer.pausedLeft ?? total;
    const endsAt = Date.now() + seconds * 1000;
    setNow(Date.now());
    setTimer({ ...timer, endsAt, pausedLeft: null });
    scheduleFocusEnd(new Date(endsAt), timer.mode);
  }

  function pause() {
    setTimer({ ...timer, pausedLeft: left, endsAt: null });
    cancelFocusEnd();
  }

  function choose(mode: Mode, minutes: number) {
    if (running) return;
    setTimer({ ...timer, mode, minutes, pausedLeft: null });
  }

  const accent = timer.mode === 'foco' ? colors.focus : colors.success;
  const started = running || timer.pausedLeft !== null;
  const goalProgress = Math.min(1, stats.focusToday / Math.max(1, settings.dailyGoalMinutes));
  const askTask = tasks.find((t) => t.id === askDone && !t.done);

  const week = useMemo(() => {
    const byDay = minutesByDay(sessions);
    return Array.from({ length: 7 }, (_, index) => {
      const iso = shiftDay(today, index - 6);
      const label = index === 6 ? 'Hoje' : new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'narrow' });
      return { iso, value: byDay.get(iso) ?? 0, label };
    });
  }, [sessions, today]);
  const max = Math.max(25, ...week.map((day) => day.value));

  return (
    <Screen>
      <Text variant="hero" accessibilityRole="header">Foco</Text>

      <View style={styles.modes}>
        {Array.from(new Set([15, 25, 50, settings.focusMinutes])).sort((a, b) => a - b).map((value) => (
          <Chip key={`f${value}`} label={`Foco ${value} min`} color={colors.focus} selected={timer.mode === 'foco' && timer.minutes === value} onPress={() => choose('foco', value)} />
        ))}
        <Chip label="Pausa 5" color={colors.success} selected={timer.mode === 'pausa' && timer.minutes === 5} onPress={() => choose('pausa', 5)} />
        <Chip label={`Pausa ${LONG_BREAK}`} color={colors.success} selected={timer.mode === 'pausa' && timer.minutes === LONG_BREAK} onPress={() => choose('pausa', LONG_BREAK)} />
      </View>

      <View style={styles.ringWrap}>
        <ProgressRing progress={(total - left) / total} size={250} stroke={16} color={accent} accessibilityLabel={`${timer.mode === 'foco' ? 'Foco' : 'Pausa'}: ${Math.ceil(left / 60)} minutos restantes`}>
          <Text variant="caption" style={{ color: accent }}>{timer.mode === 'foco' ? `FOCO · CICLO ${(timer.cycles % 4) + 1}/4` : 'PAUSA'}</Text>
          <Text style={[styles.clock, { color: colors.text }]}>{format(left)}</Text>
          <Text variant="small" tone="secondary" numberOfLines={1} style={styles.taskName}>
            {selected ? selected.title : running ? 'Concentrado…' : 'Pronto para começar'}
          </Text>
        </ProgressRing>
      </View>

      <View style={styles.controls}>
        {running ? (
          <Button label="Pausar" icon="pause" variant="secondary" onPress={pause} style={styles.flex} />
        ) : (
          <Button label={timer.pausedLeft !== null ? 'Continuar' : 'Começar'} icon="play" variant={timer.mode === 'foco' ? 'focus' : 'primary'} onPress={start} style={styles.flex} />
        )}
        {started && <Button label="Encerrar" icon="reset" variant="outline" onPress={() => finish(false, total - left)} />}
      </View>

      {askTask && (
        <Card style={styles.ask}>
          <Text variant="bodyStrong">Você concluiu “{askTask.title}”?</Text>
          <View style={styles.row}>
            <Button label="Sim, concluir" icon="check" size="md" onPress={() => { toggleTask(askTask.id); setAskDone(null); show('Tarefa concluída.'); }} />
            <Button label="Ainda não" size="md" variant="ghost" onPress={() => setAskDone(null)} />
          </View>
        </Card>
      )}

      {timer.mode === 'foco' && pending.length > 0 && (
        <View style={styles.block}>
          <Text variant="caption" tone="secondary">ESTUDANDO AGORA (OPCIONAL)</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={styles.chips}>
            {pending.map((task) => (
              <Chip key={task.id} label={task.title.length > 28 ? `${task.title.slice(0, 27)}…` : task.title} selected={timer.taskId === task.id}
                onPress={() => setTimer({ ...timer, taskId: timer.taskId === task.id ? null : task.id, blockId: null })} />
            ))}
          </ScrollView>
        </View>
      )}

      <Card style={styles.statsCard}>
        <View style={styles.goalRow}>
          <ProgressRing progress={goalProgress} size={56} stroke={6} color={colors.focus} accessibilityLabel={`Meta diária: ${stats.focusToday} de ${settings.dailyGoalMinutes} minutos`}>
            <Text variant="caption" weight="semibold" numeric>{Math.round(goalProgress * 100)}%</Text>
          </ProgressRing>
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong" numeric>{stats.focusToday} de {settings.dailyGoalMinutes} min hoje</Text>
            <Text variant="small" tone="secondary" numeric>
              {stats.streak > 0 ? `Sequência de ${stats.streak} ${stats.streak === 1 ? 'dia' : 'dias'}` : 'Comece sua sequência hoje'}
              {stats.restUsedThisWeek ? ' · descanso da semana usado' : stats.streak > 0 ? ' · 1 dia de descanso disponível' : ''}
            </Text>
          </View>
        </View>
        <View style={styles.chart} accessibilityLabel="Minutos de foco nos últimos 7 dias">
          {week.map((day) => (
            <View key={day.iso} style={styles.barCol}>
              <View style={[styles.bar, { height: Math.max(4, (day.value / max) * 72), backgroundColor: day.value ? colors.focus : colors.surfaceAlt }]} />
              <Text variant="caption" tone="muted" style={{ textTransform: 'capitalize' }}>{day.label}</Text>
            </View>
          ))}
        </View>
        <Text variant="small" tone="muted" numeric>{Math.round(stats.focusWeek / 6) / 10} h de foco nos últimos 7 dias</Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  modes: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  ringWrap: { alignItems: 'center', paddingVertical: spacing.sm },
  clock: { fontSize: 56, lineHeight: 64, fontFamily: fonts.bold, fontVariant: ['tabular-nums'], letterSpacing: -1.5 },
  taskName: { maxWidth: 180 },
  controls: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
  ask: { gap: spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  block: { gap: spacing.sm },
  chips: { gap: spacing.sm, paddingRight: spacing.xl, alignItems: 'center' },
  statsCard: { gap: spacing.lg },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  chart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 96 },
  barCol: { alignItems: 'center', gap: 6, flex: 1 },
  bar: { width: 18, borderRadius: 6 },
});
