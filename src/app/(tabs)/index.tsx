import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { QuickAdd } from '@/components/QuickAdd';
import { Screen } from '@/components/Screen';
import { TaskSection } from '@/components/TaskSection';
import { Card, Icon, Text } from '@/components/ui';
import { greeting } from '@/lib/dates';
import { useAuth } from '@/providers/AuthProvider';
import { useData } from '@/providers/DataProvider';
import { radius, spacing, useAppTheme } from '@/theme';

function summary(overdue: number, today: number, upcoming: number) {
  if (overdue > 0) return `Você tem ${overdue} ${overdue === 1 ? 'pendência atrasada' : 'pendências atrasadas'}. Comece por ${overdue === 1 ? 'ela' : 'elas'}.`;
  if (today > 0) return `${today} ${today === 1 ? 'coisa' : 'coisas'} para hoje. Você consegue!`;
  if (upcoming > 0) return `Hoje está livre. ${upcoming} ${upcoming === 1 ? 'entrega' : 'entregas'} nos próximos 7 dias.`;
  return 'Nada pendente. Que tal adiantar algo ou fazer uma sessão de foco?';
}

export default function Today() {
  const { colors } = useAppTheme();
  const { displayName } = useAuth();
  const { stats, loading, error, refresh } = useData();
  const [refreshing, setRefreshing] = useState(false);
  const firstName = displayName.split(' ')[0];
  const rawDate = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const dateLabel = rawDate.charAt(0).toUpperCase() + rawDate.slice(1);
  const nothing = !loading && stats.overdue.length + stats.today.length + stats.upcoming.length === 0;

  return (
    <Screen refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await refresh(); setRefreshing(false); }}>
      <View style={styles.header}>
        <Text variant="small" tone="secondary" style={styles.date}>{dateLabel}</Text>
        <Text variant="hero">{greeting()}{firstName ? `, ${firstName}` : ''}!</Text>
        <Text tone="secondary">{summary(stats.overdue.length, stats.today.length, stats.upcoming.length)}</Text>
      </View>

      {error ? (
        <View style={[styles.banner, { backgroundColor: colors.warningSoft }]}>
          <Icon name="alert" size={16} color={colors.warning} />
          <Text variant="small" style={{ color: colors.warning, flex: 1 }}>{error}</Text>
        </View>
      ) : null}

      <QuickAdd />

      <View style={styles.statsRow}>
        <StatPill label="Atrasadas" value={stats.overdue.length} color={colors.danger} bg={colors.dangerSoft} />
        <StatPill label="Hoje" value={stats.today.length} color={colors.warning} bg={colors.warningSoft} />
        <StatPill label="7 dias" value={stats.upcoming.length} color={colors.info} bg={colors.infoSoft} />
      </View>

      <TaskSection title="Atrasadas" tasks={stats.overdue} tone="danger" />
      <TaskSection title="Hoje" tasks={stats.today} showDate={false} />
      <TaskSection title="Próximos 7 dias" tasks={stats.upcoming} />

      {nothing && (
        <Card style={styles.empty}>
          <Text variant="heading" center>Tudo em dia ✨</Text>
          <Text tone="secondary" center>Digite acima o que precisa estudar, por exemplo “trabalho de história 20/12”.</Text>
        </Card>
      )}

      <Pressable onPress={() => router.navigate('/(tabs)/focus')} accessibilityRole="button" accessibilityLabel="Abrir o modo foco">
        <Card style={[styles.focus, { backgroundColor: colors.focusSoft, borderColor: colors.focusSoft }]}>
          <View style={[styles.focusIcon, { backgroundColor: colors.focus }]}>
            <Icon name="fire" size={20} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">{stats.focusToday > 0 ? `${stats.focusToday} min de foco hoje` : 'Comece uma sessão de foco'}</Text>
            <Text variant="small" tone="secondary">
              {stats.streak > 0 ? `🔥 Sequência de ${stats.streak} ${stats.streak === 1 ? 'dia' : 'dias'}` : '25 minutos concentrado, 5 de pausa'}
            </Text>
          </View>
          <Icon name="chevron" size={16} color={colors.focus} />
        </Card>
      </Pressable>
    </Screen>
  );
}

function StatPill({ label, value, color, bg }: { label: string; value: number; color: string; bg: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: bg }]} accessibilityLabel={`${label}: ${value}`}>
      <Text variant="title" style={{ color }}>{value}</Text>
      <Text variant="caption" style={{ color }}>{label.toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm },
  date: { fontWeight: '600' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md },
  statsRow: { flexDirection: 'row', gap: spacing.sm },
  pill: { flex: 1, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', gap: 2 },
  empty: { gap: spacing.sm, paddingVertical: spacing.xl },
  focus: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  focusIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
});
