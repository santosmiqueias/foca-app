import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { ProgressRing } from '@/components/ProgressRing';
import { Screen } from '@/components/Screen';
import { Button, Card, Chip, Text } from '@/components/ui';
import { todayISO } from '@/lib/dates';
import { ensureNotificationPermission } from '@/lib/notifications';
import { useData } from '@/providers/DataProvider';
import { useUndo } from '@/providers/UndoProvider';
import { fonts, spacing, useAppTheme } from '@/theme';

type Mode = 'foco' | 'pausa';
const presets = { foco: [25, 50], pausa: [5, 10] } as const;

function format(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
  const s = Math.floor(totalSeconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export default function Focus() {
  const { colors } = useAppTheme();
  const { tasks, sessions, stats, logFocus } = useData();
  const { show } = useUndo();
  const [mode, setMode] = useState<Mode>('foco');
  const [minutes, setMinutes] = useState<number>(25);
  const [endsAt, setEndsAt] = useState<number | null>(null); // relógio absoluto: continua certo com o app em segundo plano
  const [pausedLeft, setPausedLeft] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [taskId, setTaskId] = useState<string | null>(null);
  const notificationId = useRef<string | null>(null);

  const total = minutes * 60;
  const running = endsAt !== null;
  const left = running ? Math.max(0, Math.round((endsAt - now) / 1000)) : pausedLeft ?? total;
  const pending = useMemo(() => tasks.filter((task) => !task.done).slice(0, 8), [tasks]);
  const selected = tasks.find((task) => task.id === taskId);


  const cancelNotification = useCallback(() => {
    if (notificationId.current && Platform.OS !== 'web') Notifications.cancelScheduledNotificationAsync(notificationId.current).catch(() => undefined);
    notificationId.current = null;
  }, []);

  const finish = useCallback(async (completed: boolean, elapsedSeconds: number) => {
    setEndsAt(null);
    setPausedLeft(null);
    cancelNotification();
    if (mode === 'foco') {
      const focused = Math.round(elapsedSeconds / 60);
      if (focused >= 1) {
        try {
          await logFocus(focused, taskId);
          show(completed ? `Ciclo concluído! +${focused} min de foco. Hora da pausa.` : `Sessão salva: ${focused} min de foco.`);
        } catch {
          show('Não foi possível salvar a sessão. Verifique sua conexão.', { tone: 'error' });
        }
      }
      if (completed) { setMode('pausa'); setMinutes(presets.pausa[0]); }
    } else if (completed) {
      show('Pausa encerrada. Bora para mais um ciclo?');
      setMode('foco');
      setMinutes(presets.foco[0]);
    }
    if (completed && Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [mode, taskId, logFocus, show, cancelNotification]);

  // O relógio confere a hora real a cada meio segundo; quando chega ao fim, encerra o ciclo.
  const finishRef = useRef(finish);
  useEffect(() => { finishRef.current = finish; }, [finish]);
  useEffect(() => {
    if (endsAt === null) return;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      if (current >= endsAt) finishRef.current(true, total);
    };
    const timer = setInterval(tick, 500);
    const sub = AppState.addEventListener('change', tick);
    return () => { clearInterval(timer); sub.remove(); };
  }, [endsAt, total]);

  async function start() {
    const seconds = pausedLeft ?? total;
    const end = Date.now() + seconds * 1000;
    setEndsAt(end);
    setNow(Date.now());
    setPausedLeft(null);
    if (Platform.OS !== 'web' && (await ensureNotificationPermission())) {
      notificationId.current = await Notifications.scheduleNotificationAsync({
        content: { title: mode === 'foco' ? '✅ Ciclo de foco concluído' : '⏰ Fim da pausa', body: mode === 'foco' ? 'Respire, levante e beba água. Você mereceu a pausa.' : 'Vamos voltar aos estudos?' },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: end, channelId: 'lembretes' },
      }).catch(() => null);
    }
  }

  function pause() {
    setPausedLeft(left);
    setEndsAt(null);
    cancelNotification();
  }

  function stop() {
    finish(false, total - left);
  }

  function choose(nextMode: Mode, nextMinutes: number) {
    if (running) return;
    setMode(nextMode);
    setMinutes(nextMinutes);
    setPausedLeft(null);
  }

  const accent = mode === 'foco' ? colors.focus : colors.success;
  const started = running || pausedLeft !== null;

  // Minutos dos últimos 7 dias para o mini gráfico.
  const week = useMemo(() => {
    return Array.from({ length: 7 }, (_, index) => {
      const iso = todayISO(index - 6);
      const value = sessions.filter((session) => {
        const d = new Date(session.started_at);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        return key === iso;
      }).reduce((sum, session) => sum + session.minutes, 0);
      const label = index === 6 ? 'Hoje' : new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'narrow' });
      return { iso, value, label };
    });
  }, [sessions]);
  const max = Math.max(25, ...week.map((day) => day.value));

  return (
    <Screen>
      <Text variant="hero">Foco</Text>

      <View style={styles.modes}>
        {presets.foco.map((value) => (
          <Chip key={`f${value}`} label={`Foco ${value} min`} color={colors.focus} selected={mode === 'foco' && minutes === value} onPress={() => choose('foco', value)} />
        ))}
        {presets.pausa.map((value) => (
          <Chip key={`p${value}`} label={`Pausa ${value}`} color={colors.success} selected={mode === 'pausa' && minutes === value} onPress={() => choose('pausa', value)} />
        ))}
      </View>

      <View style={styles.ringWrap}>
        <ProgressRing progress={(total - left) / total} size={250} stroke={16} color={accent}>
          <Text variant="caption" style={{ color: accent }}>{mode === 'foco' ? 'FOCO' : 'PAUSA'}</Text>
          <Text style={[styles.clock, { color: colors.text }]} accessibilityLabel={`${Math.ceil(left / 60)} minutos restantes`}>{format(left)}</Text>
          <Text variant="small" tone="secondary" numberOfLines={1} style={styles.taskName}>
            {selected ? selected.title : running ? 'Concentrado…' : 'Pronto para começar'}
          </Text>
        </ProgressRing>
      </View>

      <View style={styles.controls}>
        {running ? (
          <Button label="Pausar" icon="pause" variant="secondary" onPress={pause} style={styles.flex} />
        ) : (
          <Button label={pausedLeft !== null ? 'Continuar' : 'Começar'} icon="play" onPress={start} style={styles.flex} />
        )}
        {started && <Button label="Encerrar" icon="reset" variant="outline" onPress={stop} />}
      </View>

      {mode === 'foco' && pending.length > 0 && (
        <View style={styles.block}>
          <Text variant="caption" tone="secondary">ESTUDANDO AGORA (OPCIONAL)</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {pending.map((task) => (
              <Chip key={task.id} label={task.title.length > 28 ? `${task.title.slice(0, 27)}…` : task.title} selected={taskId === task.id}
                onPress={() => setTaskId(taskId === task.id ? null : task.id)} />
            ))}
          </ScrollView>
        </View>
      )}

      <Card style={styles.statsCard}>
        <View style={styles.statsRow}>
          <Stat value={`${stats.focusToday}`} unit="min" label="hoje" />
          <Stat value={`${Math.round(stats.focusWeek / 6) / 10}`} unit="h" label="na semana" />
          <Stat value={`${stats.streak}`} unit={stats.streak === 1 ? 'dia' : 'dias'} label="sequência 🔥" />
        </View>
        <View style={styles.chart} accessibilityLabel="Minutos de foco nos últimos 7 dias">
          {week.map((day) => (
            <View key={day.iso} style={styles.barCol}>
              <View style={[styles.bar, { height: Math.max(4, (day.value / max) * 72), backgroundColor: day.value ? colors.focus : colors.surfaceAlt }]} />
              <Text variant="caption" tone="muted" style={{ textTransform: 'capitalize' }}>{day.label}</Text>
            </View>
          ))}
        </View>
      </Card>
    </Screen>
  );
}

function Stat({ value, unit, label }: { value: string; unit: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text variant="title">{value}<Text variant="small" tone="secondary"> {unit}</Text></Text>
      <Text variant="small" tone="secondary">{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  modes: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  ringWrap: { alignItems: 'center', paddingVertical: spacing.sm },
  clock: { fontSize: 56, fontFamily: fonts.bold, fontVariant: ['tabular-nums'], letterSpacing: -1.5 },
  taskName: { maxWidth: 180 },
  controls: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
  block: { gap: spacing.sm },
  chips: { gap: spacing.sm, paddingRight: spacing.xl },
  statsCard: { gap: spacing.lg },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  stat: { alignItems: 'center', flex: 1, gap: 2 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 96 },
  barCol: { alignItems: 'center', gap: 6, flex: 1 },
  bar: { width: 18, borderRadius: 6 },
});
