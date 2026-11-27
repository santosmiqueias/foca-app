import { StyleSheet, View } from 'react-native';
import { spacing, useAppTheme } from '@/theme';
import { ProgressRing } from './ProgressRing';
import { Card, Text } from './ui';

interface Props {
  doneToday: number;
  totalToday: number;
  overdue: number;
  today: number;
  upcoming: number;
}

/** Resumo sóbrio do dia: progresso no anel e três contadores em linha (cor só quando há atraso). */
export function DaySummary({ doneToday, totalToday, overdue, today, upcoming }: Props) {
  const { colors } = useAppTheme();
  const progress = totalToday > 0 ? doneToday / totalToday : 0;
  const ringLabel = totalToday > 0 ? `${doneToday} de ${totalToday} concluídas hoje` : 'Nada programado para hoje';

  return (
    <Card style={styles.card}>
      <ProgressRing progress={progress} size={64} stroke={6} accessibilityLabel={ringLabel}>
        <Text variant="smallStrong" weight="semibold" numeric>{totalToday > 0 ? `${doneToday}/${totalToday}` : '—'}</Text>
      </ProgressRing>
      <View style={styles.stats}>
        <Stat label="Atrasadas" value={overdue} color={overdue > 0 ? colors.danger : colors.text} />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Stat label="Hoje" value={today} color={colors.text} />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Stat label="7 dias" value={upcoming} color={colors.text} />
      </View>
    </Card>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text variant="title" numeric style={{ color }}>{value}</Text>
      <Text variant="caption" tone="muted" numberOfLines={1}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, paddingVertical: spacing.md },
  stats: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  divider: { width: 1, alignSelf: 'stretch', marginVertical: spacing.sm },
});
