import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Screen } from '@/components/Screen';
import { TaskSection } from '@/components/TaskSection';
import { Card, Chip, Icon, Text } from '@/components/ui';
import { daysUntil, fromISODate } from '@/lib/dates';
import type { Task, TaskKind } from '@/lib/types';
import { useData } from '@/providers/DataProvider';
import { radius, spacing, useAppTheme } from '@/theme';

type Status = 'pendentes' | 'concluidas';

function groupLabel(task: Task) {
  const days = daysUntil(task.due_date);
  if (days < 0) return 'Atrasadas';
  if (days === 0) return 'Hoje';
  if (days === 1) return 'Amanhã';
  if (days <= 7) return 'Esta semana';
  if (days <= 30) return 'Este mês';
  return fromISODate(task.due_date).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
}

export default function Tasks() {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { tasks, refresh } = useData();
  const [status, setStatus] = useState<Status>('pendentes');
  const [kind, setKind] = useState<TaskKind | 'todas'>('todas');
  const [subject, setSubject] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const subjects = useMemo(() => Array.from(new Set(tasks.map((task) => task.subject).filter(Boolean) as string[])).sort(), [tasks]);

  const groups = useMemo(() => {
    const filtered = tasks
      .filter((task) => (status === 'pendentes' ? !task.done : task.done))
      .filter((task) => kind === 'todas' || task.kind === kind)
      .filter((task) => !subject || task.subject === subject);
    const ordered = status === 'concluidas' ? [...filtered].sort((a, b) => (b.done_at ?? '').localeCompare(a.done_at ?? '')) : filtered;
    if (status === 'concluidas') return [{ title: 'Concluídas', items: ordered }];
    const map = new Map<string, Task[]>();
    ordered.forEach((task) => {
      const label = groupLabel(task);
      map.set(label, [...(map.get(label) ?? []), task]);
    });
    return Array.from(map, ([title, items]) => ({ title, items }));
  }, [tasks, status, kind, subject]);

  const pendingCount = tasks.filter((task) => !task.done).length;
  const doneCount = tasks.length - pendingCount;
  const empty = groups.every((group) => group.items.length === 0);

  return (
    <View style={{ flex: 1 }}>
      <Screen refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await refresh(); setRefreshing(false); }}>
        <Text variant="hero">Tarefas</Text>

        <View style={[styles.segment, { backgroundColor: colors.surfaceAlt }]} accessibilityRole="tablist">
          {(['pendentes', 'concluidas'] as Status[]).map((item) => {
            const active = status === item;
            return (
              <Pressable key={item} onPress={() => setStatus(item)} accessibilityRole="tab" accessibilityState={{ selected: active }}
                style={[styles.segmentItem, active && { backgroundColor: colors.surface }]}>
                <Text variant="bodyStrong" style={{ color: active ? colors.text : colors.textSecondary }}>
                  {item === 'pendentes' ? `Pendentes (${pendingCount})` : `Concluídas (${doneCount})`}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label="Tudo" selected={kind === 'todas' && !subject} onPress={() => { setKind('todas'); setSubject(null); }} />
          <Chip label="Provas" icon="school" color={colors.danger} selected={kind === 'prova'} onPress={() => setKind(kind === 'prova' ? 'todas' : 'prova')} />
          <Chip label="Trabalhos" icon="note" color={colors.info} selected={kind === 'trabalho'} onPress={() => setKind(kind === 'trabalho' ? 'todas' : 'trabalho')} />
          <Chip label="Tarefas" icon="tasks" selected={kind === 'tarefa'} onPress={() => setKind(kind === 'tarefa' ? 'todas' : 'tarefa')} />
          {subjects.map((item) => (
            <Chip key={item} label={item} selected={subject === item} onPress={() => setSubject(subject === item ? null : item)} />
          ))}
        </ScrollView>

        {groups.map((group) => (
          <TaskSection key={group.title} title={group.title} tasks={group.items} tone={group.title === 'Atrasadas' ? 'danger' : 'default'} />
        ))}

        {empty && (
          <Card style={styles.empty}>
            <Text variant="heading" center>{status === 'pendentes' ? 'Nenhuma pendência aqui 🎉' : 'Nada concluído ainda'}</Text>
            <Text tone="secondary" center>
              {status === 'pendentes' ? 'Toque no + para adicionar uma prova, um trabalho ou uma tarefa.' : 'Quando você concluir algo, aparece aqui.'}
            </Text>
          </Card>
        )}
      </Screen>

      <Pressable
        onPress={() => router.push('/task/new')}
        accessibilityRole="button"
        accessibilityLabel="Nova tarefa"
        style={({ pressed }) => [styles.fab, { backgroundColor: pressed ? colors.primaryPressed : colors.primary, bottom: insets.bottom + 96 }]}>
        <Icon name="add" size={28} color={colors.onPrimary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  segment: { flexDirection: 'row', padding: 4, borderRadius: radius.md },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius.sm },
  chips: { gap: spacing.sm, paddingRight: spacing.xl },
  empty: { gap: spacing.sm, paddingVertical: spacing.xl },
  fab: { position: 'absolute', right: spacing.xl, width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', elevation: 6, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } },
});
