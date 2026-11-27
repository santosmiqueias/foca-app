import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { KindBadge } from '@/components/KindBadge';
import { Screen } from '@/components/Screen';
import { StackHeader } from '@/components/StackHeader';
import { Button, Card, Icon, Text } from '@/components/ui';
import { dueInfo, relativeDateLabel } from '@/lib/dates';
import { useData } from '@/providers/DataProvider';
import { useUndo } from '@/providers/UndoProvider';
import { radius, spacing, useAppTheme } from '@/theme';

const MAX = 3;

/** Ritual da manhã: escolher até 3 prioridades do dia em 30 segundos. */
export default function Ritual() {
  const { colors } = useAppTheme();
  const { tasks, stats, today, pinForToday } = useData();
  const { show } = useUndo();
  const [picked, setPicked] = useState<string[]>(stats.pinned.map((t) => t.id));
  const [saving, setSaving] = useState(false);

  // Sugestões: atrasadas, hoje, provas com revisão e o que vence nos próximos dias.
  const options = useMemo(() => {
    const revisionTaskIds = new Set(stats.blocksToday.map((b) => b.task_id));
    const list = tasks.filter((t) => !t.done && t.source !== 'group' && (t.due_date <= today ? true : revisionTaskIds.has(t.id) || stats.upcoming.includes(t)));
    return list.slice(0, 12);
  }, [tasks, stats, today]);

  function toggle(id: string) {
    setPicked((list) => (list.includes(id) ? list.filter((x) => x !== id) : list.length >= MAX ? list : [...list, id]));
  }

  async function save() {
    setSaving(true);
    await pinForToday(picked);
    show(picked.length ? `${picked.length} ${picked.length === 1 ? 'prioridade definida' : 'prioridades definidas'} para hoje.` : 'Prioridades limpas.');
    router.back();
  }

  return (
    <Screen>
      <StackHeader modal title="3 coisas para hoje" subtitle="Escolha o que realmente importa. O resto pode esperar." />
      {options.length === 0 ? (
        <Card style={styles.empty}>
          <Text variant="heading" center>Nada pendente por perto</Text>
          <Text tone="secondary" center>Que tal adiantar algo da semana ou fazer uma sessão de foco?</Text>
        </Card>
      ) : (
        <View style={styles.list} accessibilityRole="list">
          {options.map((task) => {
            const selected = picked.includes(task.id);
            const disabled = !selected && picked.length >= MAX;
            const due = dueInfo(task.due_date, false);
            return (
              <Pressable key={task.id} onPress={() => toggle(task.id)} disabled={disabled} accessibilityRole="checkbox" accessibilityState={{ checked: selected, disabled }}
                accessibilityLabel={`${task.title}, ${due.label}`}
                style={({ pressed }) => [styles.item, { backgroundColor: selected ? colors.primarySoft : pressed ? colors.surfaceAlt : colors.surface, borderColor: selected ? colors.primary : colors.border, opacity: disabled ? 0.5 : 1 }]}>
                <View style={[styles.box, { borderColor: selected ? colors.primary : colors.borderStrong, backgroundColor: selected ? colors.primary : 'transparent' }]}>
                  {selected && <Icon name="check" size={14} color={colors.onPrimary} />}
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text variant="bodyStrong" numberOfLines={2}>{task.title}</Text>
                  <View style={styles.meta}>
                    {task.kind !== 'tarefa' && <KindBadge kind={task.kind} />}
                    <Text variant="small" style={{ color: due.tone === 'overdue' ? colors.danger : due.tone === 'today' ? colors.warning : colors.textMuted }}>
                      {due.tone === 'overdue' || due.tone === 'today' ? due.label : relativeDateLabel(task.due_date)}
                    </Text>
                    {stats.blocksToday.some((b) => b.task_id === task.id) && <Text variant="small" tone="focus">Revisão hoje</Text>}
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
      <Text variant="small" tone="muted" center>{picked.length} de {MAX} escolhidas</Text>
      <Button label="Definir prioridades" icon="check" onPress={save} loading={saving} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  empty: { gap: spacing.sm, paddingVertical: spacing.xl },
  list: { gap: spacing.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: radius.md, borderWidth: 1, minHeight: 64 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
});
