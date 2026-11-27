import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { DaySummary } from '@/components/DaySummary';
import { EmptyState } from '@/components/EmptyState';
import { FocusCard } from '@/components/FocusCard';
import { QuickAdd, type QuickAddHandle } from '@/components/QuickAdd';
import { Screen } from '@/components/Screen';
import { TodaySkeleton } from '@/components/Skeleton';
import { SyncBanner } from '@/components/SyncBanner';
import { TaskSection } from '@/components/TaskSection';
import { Text } from '@/components/ui';
import { daysUntil, greeting, todayISO } from '@/lib/dates';
import { useAuth } from '@/providers/AuthProvider';
import { useData } from '@/providers/DataProvider';
import { spacing } from '@/theme';

function summary(overdue: number, today: number, upcoming: number) {
  if (overdue > 0) return `Você tem ${overdue} ${overdue === 1 ? 'pendência atrasada' : 'pendências atrasadas'}. Comece por ${overdue === 1 ? 'ela' : 'elas'}.`;
  if (today > 0) return `${today} ${today === 1 ? 'coisa' : 'coisas'} para hoje. Você consegue.`;
  if (upcoming > 0) return `Hoje está livre. ${upcoming} ${upcoming === 1 ? 'entrega' : 'entregas'} nos próximos 7 dias.`;
  return 'Nada pendente. Que tal adiantar algo ou fazer uma sessão de foco?';
}

export default function Today() {
  const { displayName } = useAuth();
  const { tasks, stats, loading, error, refresh } = useData();
  const [refreshing, setRefreshing] = useState(false);
  const quickAdd = useRef<QuickAddHandle>(null);

  const firstName = displayName.split(' ')[0];
  const rawDate = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const dateLabel = rawDate.charAt(0).toUpperCase() + rawDate.slice(1);

  // Concluídas hoje continuam visíveis (riscadas) no bloco "Hoje" e alimentam o anel de progresso.
  const doneToday = useMemo(() => {
    const today = todayISO();
    return tasks.filter((task) => task.done && task.done_at && localDay(task.done_at) === today && daysUntil(task.due_date) <= 0);
  }, [tasks]);
  const todayList = useMemo(() => [...stats.today, ...doneToday], [stats.today, doneToday]);
  const totalToday = stats.today.length + stats.overdue.length + doneToday.length;

  const showSkeleton = loading && tasks.length === 0;
  const nothingPending = !loading && stats.overdue.length + stats.today.length + stats.upcoming.length === 0;

  async function onRefresh() {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      <View style={styles.header}>
        <Text variant="small" weight="medium" tone="muted">{dateLabel}</Text>
        <Text variant="hero" accessibilityRole="header" maxFontSizeMultiplier={1.4}>
          {greeting()}{firstName ? `, ${firstName}` : ''}!
        </Text>
        <Text tone="secondary">{summary(stats.overdue.length, stats.today.length, stats.upcoming.length)}</Text>
      </View>

      {error ? <SyncBanner message={error} onRetry={onRefresh} /> : null}

      <QuickAdd ref={quickAdd} />

      {showSkeleton ? (
        <TodaySkeleton />
      ) : (
        <>
          <DaySummary doneToday={doneToday.length} totalToday={totalToday} overdue={stats.overdue.length} today={stats.today.length} upcoming={stats.upcoming.length} />

          <View style={styles.sections}>
            <TaskSection title="Atrasadas" tasks={stats.overdue} tone="danger" />
            <TaskSection title="Hoje" tasks={todayList} showDate={false} />
            <TaskSection title="Próximos 7 dias" tasks={stats.upcoming} />
          </View>

          {nothingPending ? (
            <EmptyState onExample={(text) => quickAdd.current?.fill(text)} />
          ) : (
            <FocusCard minutesToday={stats.focusToday} streak={stats.streak} />
          )}
        </>
      )}
    </Screen>
  );
}

function localDay(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs },
  sections: { gap: spacing.xl },
});
