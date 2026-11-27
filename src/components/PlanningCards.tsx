import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { radius, spacing, touchTarget, useAppTheme } from '@/theme';
import { Icon, Text, type IconName } from './ui';

function ActionCard({ icon, title, subtitle, onPress, label }: { icon: IconName; title: string; subtitle: string; onPress: () => void; label: string }) {
  const { colors } = useAppTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => [styles.card, { backgroundColor: pressed ? colors.surfaceAlt : colors.surface, borderColor: colors.border }]}>
      <View style={[styles.icon, { backgroundColor: colors.surfaceAlt }]}>
        <Icon name={icon} size={18} color={colors.text} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="small" tone="secondary">{subtitle}</Text>
      </View>
      <Icon name="chevron" size={14} color={colors.textMuted} />
    </Pressable>
  );
}

/** Ritual do dia (quando ainda não há prioridades) e resumo semanal (domingo e segunda). */
export function PlanningCards({ hasPinned, pendingCount, weekday }: { hasPinned: boolean; pendingCount: number; weekday: number }) {
  const showWeekly = weekday === 0 || weekday === 1;
  return (
    <View style={styles.wrap}>
      {!hasPinned && pendingCount > 2 && (
        <ActionCard icon="bolt" title="Escolha 3 prioridades" subtitle="30 segundos para decidir o que importa hoje." label="Escolher as prioridades de hoje" onPress={() => router.push('/ritual')} />
      )}
      {showWeekly && (
        <ActionCard icon="calendar" title="Seu resumo da semana" subtitle="O que você fez e o que vem por aí." label="Abrir o resumo da semana" onPress={() => router.push('/weekly')} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, minHeight: 64 },
  icon: { width: touchTarget - 4, height: touchTarget - 4, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
