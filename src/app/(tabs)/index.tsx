import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { DaySummary } from '@/components/DaySummary';
import { EmptyState } from '@/components/EmptyState';
import { FocusCard } from '@/components/FocusCard';
import { HabitsToday } from '@/components/HabitsToday';
import { NotificationPrompt } from '@/components/NotificationPrompt';
import { PlanningCards } from '@/components/PlanningCards';
import { QuickAdd, type QuickAddHandle } from '@/components/QuickAdd';
import { RevisionBlocks } from '@/components/RevisionBlocks';
import { Screen } from '@/components/Screen';
import { TodaySkeleton } from '@/components/Skeleton';
import { SyncBanner } from '@/components/SyncBanner';
import { TaskSection } from '@/components/TaskSection';
import { Text } from '@/components/ui';
import { greeting } from '@/lib/dates';
import { useAuth } from '@/providers/AuthProvider';
import { useData } from '@/providers/DataProvider';
import { useSettings } from '@/providers/SettingsProvider';
import { spacing } from '@/theme';

function summary(overdue: number, today: number, upcoming: number, pinned: number) {
  if (overdue > 0) return `Você tem ${overdue} ${overdue === 1 ? 'pendência atrasada' : 'pendências atrasadas'}. Comece por ${overdue === 1 ? 'ela' : 'elas'}.`;
  if (pinned > 0) return `Suas ${pinned === 1 ? 'prioridade de hoje está' : `${pinned} prioridades de hoje estão`} logo abaixo.`;
  if (today > 0) return `${today} ${today === 1 ? 'coisa' : 'coisas'} para hoje. Você consegue.`;
  if (upcoming > 0) return `Hoje está livre. ${upcoming} ${upcoming === 1 ? 'entrega' : 'entregas'} nos próximos 7 dias.`;
  return 'Nada pendente. Que tal adiantar algo ou fazer uma sessão de foco?';
}

type SectionKey = 'overdue' | 'today' | 'upcoming';

export default function Today() {
  const { displayName } = useAuth();
  const { settings } = useSettings();
  const { tasks, stats, loading, error, refresh, pendingCount } = useData();
  const [refreshing, setRefreshing] = useState(false);
  const quickAdd = useRef<QuickAddHandle>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const positions = useRef<Partial<Record<SectionKey, number>>>({});
  const sectionsTop = useRef(0);

  const firstName = displayName.split(' ')[0];
  const now = new Date();
  const rawDate = now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const dateLabel = rawDate.charAt(0).toUpperCase() + rawDate.slice(1);

  // Prioridades do dia ficam no topo; as demais seções não repetem o que já está fixado.
  const pinnedIds = useMemo(() => new Set(stats.pinned.filter((t) => !t.done).map((t) => t.id)), [stats.pinned]);
  const pinned = useMemo(() => stats.pinned.filter((t) => !t.done), [stats.pinned]);
  const overdue = useMemo(() => stats.overdue.filter((t) => !pinnedIds.has(t.id)), [stats.overdue, pinnedIds]);
  const todayList = useMemo(() => [...stats.today.filter((t) => !pinnedIds.has(t.id)), ...stats.doneToday], [stats.today, stats.doneToday, pinnedIds]);
  const upcoming = useMemo(() => stats.upcoming.filter((t) => !pinnedIds.has(t.id)), [stats.upcoming, pinnedIds]);
  const totalToday = stats.today.length + stats.overdue.length + stats.doneToday.length;
  const suggestion = pinned[0] ?? stats.overdue[0] ?? stats.today[0];

  const showSkeleton = loading && tasks.length === 0;
  const nothingPending = !loading && stats.overdue.length + stats.today.length + stats.upcoming.length === 0;

  async function onRefresh() {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }

  function scrollTo(section: SectionKey) {
    const y = positions.current[section];
    if (y !== undefined) scrollRef.current?.scrollTo({ y: Math.max(0, y - 16), animated: true });
  }

  const trackLayout = (key: SectionKey) => (event: { nativeEvent: { layout: { y: number } } }) => {
    positions.current[key] = event.nativeEvent.layout.y + sectionsTop.current;
  };

  return (
    <Screen ref={scrollRef} refreshing={refreshing} onRefresh={onRefresh}>
      <View style={styles.header}>
        <Text variant="small" weight="medium" tone="muted">{dateLabel}</Text>
        <Text variant="hero" accessibilityRole="header" maxFontSizeMultiplier={1.4}>
          {greeting()}{firstName ? `, ${firstName}` : ''}!
        </Text>
        <Text tone="secondary">{summary(stats.overdue.length, stats.today.length, stats.upcoming.length, pinned.length)}</Text>
      </View>

      {error ? <SyncBanner message={pendingCount ? `${error} (${pendingCount} ${pendingCount === 1 ? 'mudança' : 'mudanças'} na fila)` : error} onRetry={onRefresh} /> : null}

      <QuickAdd ref={quickAdd} />

      <NotificationPrompt hasTasks={tasks.length > 0} />

      {showSkeleton ? (
        <TodaySkeleton />
      ) : (
        <>
          <DaySummary doneToday={stats.doneToday.length} totalToday={totalToday} overdue={stats.overdue.length} today={stats.today.length}
            upcoming={stats.upcoming.length} onSelect={scrollTo} />

          <HabitsToday />

          <PlanningCards hasPinned={stats.pinned.length > 0} pendingCount={stats.pendingCount} weekday={now.getDay()} />

          <View style={styles.sections} onLayout={(e) => { sectionsTop.current = e.nativeEvent.layout.y; }}>
            <TaskSection title="Prioridades de hoje" tasks={pinned} />
            <RevisionBlocks blocks={stats.blocksToday} tasks={tasks} />
            <View onLayout={trackLayout('overdue')}><TaskSection title="Atrasadas" tasks={overdue} tone="danger" /></View>
            <View onLayout={trackLayout('today')}><TaskSection title="Hoje" tasks={todayList} showDate={false} /></View>
            <View onLayout={trackLayout('upcoming')}><TaskSection title="Próximos 7 dias" tasks={upcoming} /></View>
          </View>

          {nothingPending ? (
            <EmptyState onExample={(text) => quickAdd.current?.fill(text)} />
          ) : (
            <FocusCard minutesToday={stats.focusToday} streak={stats.streak} goal={settings.dailyGoalMinutes}
              suggestion={suggestion ? { id: suggestion.id, title: suggestion.title } : undefined} />
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs },
  sections: { gap: spacing.xl },
});
