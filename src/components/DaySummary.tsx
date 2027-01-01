import { Pressable, StyleSheet, View } from 'react-native';
import { spacing, useAppTheme } from '@/theme';
import { ProgressRing } from './ProgressRing';
import { Card, Text } from './ui';

interface Props {
  onSelect?: (section: 'overdue' | 'today' | 'upcoming') => void;
  doneToday: number;
  totalToday: number;
  overdue: number;
  today: number;
  upcoming: number;
}

/** Resumo do dia: progresso no anel (tinta) e três contadores, cada um com a sua cor: atraso em vermelho, hoje em azul, próximos dias em violeta. */
export function DaySummary({ doneToday, totalToday, overdue, today, upcoming, onSelect }: Props) {
  const { colors } = useAppTheme();
  const progress = totalToday > 0 ? doneToday / totalToday : 0;
  const ringLabel = totalToday > 0 ? `${doneToday} de ${totalToday} concluídas hoje` : 'Nada programado para hoje';

  return (
    <Card style={styles.card}>
      <ProgressRing progress={progress} size={64} stroke={6} accessibilityLabel={ringLabel}>
        <Text variant="smallStrong" weight="semibold" numeric>{totalToday > 0 ? `${doneToday}/${totalToday}` : '—'}</Text>
      </ProgressRing>
      <View style={styles.stats}>
        <Stat label="Atrasadas" value={overdue} color={overdue > 0 ? colors.danger : colors.textMuted} onPress={overdue ? () => onSelect?.('overdue') : undefined} />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Stat label="Hoje" value={today} color={colors.primary} onPress={today ? () => onSelect?.('today') : undefined} />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Stat label="7 dias" value={upcoming} color={colors.upcoming} onPress={upcoming ? () => onSelect?.('upcoming') : undefined} />
      </View>
    </Card>
  );
}

function Stat({ label, value, color, onPress }: { label: string; value: number; color: string; onPress?: () => void }) {
  const { colors } = useAppTheme();
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : 'text'} accessibilityLabel={`${label}: ${value}`}
      accessibilityHint={onPress ? 'Mostra essa seção' : undefined}
      style={({ pressed }) => [styles.stat, { backgroundColor: pressed ? colors.surfaceAlt : 'transparent' }]}>
      <Text variant="title" numeric style={{ color }}>{value}</Text>
      <Text variant="caption" tone="muted" numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, paddingVertical: spacing.md },
  stats: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  stat: { flex: 1, alignItems: 'center', gap: 2, minHeight: 56, justifyContent: 'center', borderRadius: 12 },
  divider: { width: 1, alignSelf: 'stretch', marginVertical: spacing.sm },
});
