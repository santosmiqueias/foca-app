import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { StackHeader } from '@/components/StackHeader';
import { Button, Chip, Icon, Text } from '@/components/ui';
import { describeDays, habitStreak, habitSuggestions } from '@/lib/habits';
import { useHabits } from '@/providers/HabitsProvider';
import { radius, spacing, touchTarget, useAppTheme } from '@/theme';

/** Rotina: hábitos com horário que se repetem (remédio, água, academia, estudo…). */
export default function Habits() {
  const { colors } = useAppTheme();
  const { habits, log, today } = useHabits();
  const sorted = [...habits].sort((a, b) => a.time.localeCompare(b.time));
  const used = new Set(habits.map((h) => h.title.toLowerCase()));
  const suggestions = habitSuggestions.filter((s) => !used.has(s.title.toLowerCase()));

  const openNew = (preset?: { title: string; time: string; days: number[] }) =>
    router.push({ pathname: '/habit/[id]', params: preset ? { id: 'new', title: preset.title, time: preset.time, days: preset.days.join(',') } : { id: 'new' } });

  return (
    <Screen>
      <StackHeader title="Rotina" subtitle="Um lembrete por hábito, no horário certo. Marcou como feito, ele não insiste." />

      <Button label="Novo hábito" icon="add" onPress={() => openNew()} />

      {sorted.length > 0 && (
        <View style={styles.list}>
          {sorted.map((habit) => {
            const streak = habitStreak(habit, log, today);
            return (
              <Pressable key={habit.id} onPress={() => router.push({ pathname: '/habit/[id]', params: { id: habit.id } })} accessibilityRole="button"
                accessibilityLabel={`${habit.title}, ${habit.time}, ${describeDays(habit.days)}. Toque para editar`}
                style={({ pressed }) => [styles.item, { backgroundColor: pressed ? colors.surfaceAlt : colors.surface, borderColor: colors.border }]}>
                <View style={[styles.time, { backgroundColor: colors.surfaceAlt }]}>
                  <Text variant="smallStrong" weight="semibold" numeric>{habit.time}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong" numberOfLines={2}>{habit.title}</Text>
                  <Text variant="small" tone="muted">
                    {describeDays(habit.days)}{streak > 1 ? ` · ${streak} dias seguidos` : ''}
                  </Text>
                </View>
                <Icon name={habit.remind ? 'bell' : 'bellOff'} size={16} color={habit.remind ? colors.text : colors.textMuted} />
                <Icon name="chevron" size={16} color={colors.textMuted} />
              </Pressable>
            );
          })}
        </View>
      )}

      {suggestions.length > 0 && (
        <View style={styles.block}>
          <Text variant="caption" tone="secondary">{sorted.length ? 'MAIS IDEIAS' : 'COMECE COM UMA SUGESTÃO'}</Text>
          <View style={styles.chips}>
            {suggestions.map((s) => (
              <Chip key={s.title} label={`${s.title} · ${s.time}`} icon="add" onPress={() => openNew(s)} />
            ))}
          </View>
        </View>
      )}

      <Text variant="small" tone="muted">
        Sua rotina fica salva neste celular e não aparece para outras pessoas.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: touchTarget + 16, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1 },
  time: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.sm },
  block: { gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
