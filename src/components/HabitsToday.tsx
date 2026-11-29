import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { habitsForDay, habitStreak, isDoneOn } from '@/lib/habits';
import { useHabits } from '@/providers/HabitsProvider';
import { radius, spacing, touchTarget, useAppTheme } from '@/theme';
import { Button, Card, Icon, Text } from './ui';

/** "Rotina de hoje" na tela Hoje: marcar com um toque, ver a sequência e ir para a tela da rotina. */
export function HabitsToday() {
  const { colors } = useAppTheme();
  const { habits, log, ready, today, toggleDone } = useHabits();
  if (!ready) return null;

  if (habits.length === 0) {
    return (
      <Card variant="soft" style={styles.empty}>
        <View style={styles.titleRow}>
          <Icon name="today" size={16} color={colors.text} />
          <Text variant="bodyStrong">Rotina diária</Text>
        </View>
        <Text tone="secondary">Remédio, água em jejum, academia, estudo… Lembretes que se repetem, sem insistir.</Text>
        <Button label="Montar minha rotina" icon="add" size="md" variant="outline" onPress={() => router.push('/habits')} />
      </Card>
    );
  }

  const list = habitsForDay(habits, today);
  if (list.length === 0) return null;
  const doneCount = list.filter((h) => isDoneOn(log, h.id, today)).length;

  return (
    <View style={styles.section} accessibilityRole="list" accessibilityLabel={`Rotina de hoje, ${doneCount} de ${list.length} feitos`}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text variant="smallStrong" weight="semibold" accessibilityRole="header">Rotina de hoje</Text>
          <Text variant="small" tone="muted" numeric>{doneCount}/{list.length}</Text>
        </View>
        <Pressable onPress={() => router.push('/habits')} hitSlop={8} accessibilityRole="button" accessibilityLabel="Gerenciar rotina">
          <Text variant="small" weight="semibold">Gerenciar</Text>
        </Pressable>
      </View>
      <View style={styles.list}>
        {list.map((habit) => {
          const done = isDoneOn(log, habit.id, today);
          const streak = habitStreak(habit, log, today);
          return (
            <Pressable key={habit.id} onPress={() => toggleDone(habit.id)} accessibilityRole="checkbox" accessibilityState={{ checked: done }}
              accessibilityLabel={`${habit.title}, ${habit.time}${streak > 1 ? `, ${streak} dias seguidos` : ''}`}
              style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.surfaceAlt : colors.surface, borderColor: colors.border }]}>
              <Icon name={done ? 'checkCircle' : 'circle'} size={24} color={done ? colors.success : colors.textMuted} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" tone={done ? 'muted' : 'default'} style={done ? styles.doneText : undefined} numberOfLines={2}>{habit.title}</Text>
                <Text variant="small" tone="muted" numeric>{habit.time}{habit.remind ? '' : ' · sem lembrete'}</Text>
              </View>
              {streak > 1 && (
                <View style={[styles.streak, { backgroundColor: colors.warningSoft }]}>
                  <Icon name="fire" size={12} color={colors.warning} />
                  <Text variant="small" weight="semibold" numeric style={{ color: colors.warning }}>{streak}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { gap: spacing.md },
  section: { gap: spacing.md },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  list: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: touchTarget + 12, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1 },
  doneText: { textDecorationLine: 'line-through' },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.pill },
});
