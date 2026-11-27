import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { KindBadge } from '@/components/KindBadge';
import { Screen } from '@/components/Screen';
import { StackHeader } from '@/components/StackHeader';
import { Button, Card, Text } from '@/components/ui';
import { relativeDateLabel } from '@/lib/dates';
import { localDay, minutesByDay, shiftDay } from '@/lib/stats';
import { useData } from '@/providers/DataProvider';
import { useUndo } from '@/providers/UndoProvider';
import { spacing, useAppTheme } from '@/theme';

/** Resumo semanal: o que foi feito nos últimos 7 dias e o que vem na próxima semana. */
export default function Weekly() {
  const { colors } = useAppTheme();
  const { tasks, sessions, stats, blocks, today, createPlan } = useData();
  const { show } = useUndo();

  const summary = useMemo(() => {
    const start = shiftDay(today, -6);
    const done = tasks.filter((t) => t.done && t.done_at && localDay(t.done_at) >= start);
    const byDay = minutesByDay(sessions);
    const days = Array.from({ length: 7 }, (_, i) => shiftDay(today, i - 6)).map((day) => ({ day, minutes: byDay.get(day) ?? 0 }));
    const next = tasks.filter((t) => !t.done && t.due_date > today && t.due_date <= shiftDay(today, 7));
    const lateDone = done.filter((t) => t.done_at && localDay(t.done_at) > t.due_date).length;
    return { done, days, next, lateDone, best: days.reduce((a, b) => (b.minutes > a.minutes ? b : a), days[0]) };
  }, [tasks, sessions, today]);

  const max = Math.max(25, ...summary.days.map((d) => d.minutes));
  const exams = summary.next.filter((t) => t.kind === 'prova' && t.source !== 'group');

  return (
    <Screen>
      <StackHeader modal title="Sua semana" subtitle="Um minuto para olhar para trás e planejar a próxima." />

      <Card style={styles.card}>
        <View style={styles.stats}>
          <Stat value={summary.done.length} label="concluídas" />
          <Stat value={stats.focusWeek} label="min de foco" />
          <Stat value={stats.streak} label={stats.streak === 1 ? 'dia seguido' : 'dias seguidos'} />
        </View>
        <View style={styles.chart} accessibilityLabel="Minutos de foco por dia nesta semana">
          {summary.days.map((d) => (
            <View key={d.day} style={styles.barCol}>
              <View style={[styles.bar, { height: Math.max(4, (d.minutes / max) * 64), backgroundColor: d.minutes ? colors.focus : colors.surfaceAlt }]} />
              <Text variant="caption" tone="muted">{new Date(`${d.day}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'narrow' })}</Text>
            </View>
          ))}
        </View>
        <Text variant="small" tone="secondary">
          {summary.done.length === 0 ? 'Semana mais leve. Recomeçar é parte do processo.' : summary.lateDone > 0 ? `${summary.lateDone} entregas foram concluídas depois do prazo. Os lembretes antecipados podem ajudar.` : 'Tudo entregue no prazo. Excelente constância!'}
        </Text>
      </Card>

      <View style={styles.section}>
        <Text variant="smallStrong" weight="semibold" accessibilityRole="header">Próximos 7 dias · {summary.next.length}</Text>
        {summary.next.length === 0 && <Text tone="secondary">Nada marcado. Semana livre para adiantar.</Text>}
        {summary.next.map((t) => (
          <View key={t.id} style={[styles.item, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text variant="bodyStrong" numberOfLines={1}>{t.title}</Text>
              <View style={styles.meta}>
                {t.kind !== 'tarefa' && <KindBadge kind={t.kind} />}
                <Text variant="small" tone="muted" numeric>{relativeDateLabel(t.due_date)}{t.due_time ? ` · ${t.due_time}` : ''}</Text>
              </View>
            </View>
            {t.kind === 'prova' && t.source !== 'group' && !blocks.some((b) => b.task_id === t.id) && (
              <Button label="Plano" variant="secondary" size="md" onPress={async () => { const created = await createPlan(t.id); show(`Plano criado: ${created.length} blocos de revisão.`); }} />
            )}
          </View>
        ))}
      </View>

      {exams.length > 0 && <Text variant="small" tone="secondary">Provas na semana: {exams.map((e) => e.title).join(', ')}.</Text>}
      <Button label="Escolher prioridades de hoje" icon="today" onPress={() => router.replace('/ritual')} />
    </Screen>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text variant="title" numeric>{value}</Text>
      <Text variant="caption" tone="muted">{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.lg },
  stats: { flexDirection: 'row' },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', height: 84 },
  barCol: { flex: 1, alignItems: 'center', gap: 6 },
  bar: { width: 16, borderRadius: 5 },
  section: { gap: spacing.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: 14, borderWidth: 1 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
