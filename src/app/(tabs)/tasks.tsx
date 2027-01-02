import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KindBadge } from '@/components/KindBadge';
import { Screen } from '@/components/Screen';
import { TaskSection } from '@/components/TaskSection';
import { Button, Card, Chip, Icon, Text } from '@/components/ui';
import { daysUntil, fromISODate, relativeDateLabel } from '@/lib/dates';
import { normalize } from '@/lib/parser';
import type { Task, TaskKind } from '@/lib/types';
import { useAuth } from '@/providers/AuthProvider';
import { useData } from '@/providers/DataProvider';
import { useUndo } from '@/providers/UndoProvider';
import { fonts, radius, spacing, touchTarget, useAppTheme } from '@/theme';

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
  const { user } = useAuth();
  const { tasks, subjects: subjectList, refresh, bulk, toggleTask, restoreTask, updateTask } = useData();
  const { show } = useUndo();
  const [status, setStatus] = useState<Status>('pendentes');
  const [kind, setKind] = useState<TaskKind | 'todas'>('todas');
  const [subject, setSubject] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const subjects = useMemo(() => {
    const names = Array.from(new Set([...subjectList.map((s) => s.name), ...(tasks.map((task) => task.subject).filter(Boolean) as string[])]));
    return names.sort((a, b) => a.localeCompare(b, 'pt-BR')).map((name) => ({ name, color: subjectList.find((s) => s.name.toLowerCase() === name.toLowerCase())?.color }));
  }, [tasks, subjectList]);

  const filtered = useMemo(() => {
    const term = normalize(query.trim());
    return tasks
      .filter((task) => (status === 'pendentes' ? !task.done : task.done))
      .filter((task) => kind === 'todas' || task.kind === kind)
      .filter((task) => !subject || task.subject?.toLowerCase() === subject.toLowerCase())
      .filter((task) => !term || normalize(`${task.title} ${task.subject ?? ''} ${task.notes ?? ''} ${task.group_name ?? ''}`).includes(term));
  }, [tasks, status, kind, subject, query]);

  const groups = useMemo(() => {
    if (status === 'concluidas') return [{ title: 'Concluídas', items: [...filtered].sort((a, b) => (b.done_at ?? '').localeCompare(a.done_at ?? '')) }];
    const map = new Map<string, Task[]>();
    filtered.forEach((task) => {
      const label = groupLabel(task);
      map.set(label, [...(map.get(label) ?? []), task]);
    });
    return Array.from(map, ([title, items]) => ({ title, items }));
  }, [filtered, status]);

  const pendingCount = tasks.filter((task) => !task.done).length;
  const doneCount = tasks.length - pendingCount;

  function toggleSelect(id: string) {
    setSelected((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  }

  async function runBulk(action: 'complete' | 'postpone' | 'delete') {
    const ids = [...selected];
    const before = tasks.filter((t) => ids.includes(t.id));
    await bulk(ids, action);
    setSelected([]);
    setSelecting(false);
    const label = action === 'complete' ? 'concluídas' : action === 'postpone' ? 'adiadas para amanhã' : 'excluídas';
    show(`${ids.length} ${ids.length === 1 ? 'tarefa' : 'tarefas'} ${label}.`, {
      onUndo: async () => {
        for (const task of before) {
          if (action === 'complete') await toggleTask(task.id, task.done);
          if (action === 'postpone') await updateTask(task.id, { due_date: task.due_date });
          if (action === 'delete' && task.source !== 'group') await restoreTask(task);
        }
      },
    });
  }

  return (
    <View style={{ flex: 1 }}>
      <Screen refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await refresh(); setRefreshing(false); }}>
        <View style={styles.titleRow}>
          <Text variant="hero" accessibilityRole="header">Tarefas</Text>
          <Button label={selecting ? 'Cancelar' : 'Selecionar'} variant="ghost" size="md" onPress={() => { setSelecting(!selecting); setSelected([]); }} />
        </View>

        <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Icon name="search" size={16} color={colors.textMuted} />
          <TextInput value={query} onChangeText={setQuery} placeholder="Buscar por tarefa, matéria ou anotação" placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { color: colors.text }]} accessibilityLabel="Buscar tarefas" returnKeyType="search" />
          {query ? <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Limpar busca"><Icon name="close" size={16} color={colors.textMuted} /></Pressable> : null}
        </View>

        <View style={[styles.segment, { backgroundColor: colors.surfaceAlt }]} accessibilityRole="tablist">
          {(['pendentes', 'concluidas'] as Status[]).map((item) => {
            const active = status === item;
            return (
              <Pressable key={item} onPress={() => setStatus(item)} accessibilityRole="tab" accessibilityState={{ selected: active }}
                style={[styles.segmentItem, active && { backgroundColor: colors.surface }]}>
                <Text variant="bodyStrong" numeric style={{ color: active ? colors.text : colors.textSecondary }}>
                  {item === 'pendentes' ? `Pendentes (${pendingCount})` : `Concluídas (${doneCount})`}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll} contentContainerStyle={styles.chips}>
          <Chip label="Tudo" selected={kind === 'todas' && !subject} onPress={() => { setKind('todas'); setSubject(null); }} />
          <Chip label="Provas" icon="school" color={colors.kindProvaFg} selected={kind === 'prova'} onPress={() => setKind(kind === 'prova' ? 'todas' : 'prova')} />
          <Chip label="Trabalhos" icon="note" color={colors.kindTrabalhoFg} selected={kind === 'trabalho'} onPress={() => setKind(kind === 'trabalho' ? 'todas' : 'trabalho')} />
          <Chip label="Tarefas" icon="tasks" color={colors.kindTarefaFg} selected={kind === 'tarefa'} onPress={() => setKind(kind === 'tarefa' ? 'todas' : 'tarefa')} />
          {subjects.map((item) => (
            <Chip key={item.name} label={item.name} selected={subject === item.name} onPress={() => setSubject(subject === item.name ? null : item.name)} icon={item.color ? undefined : 'school'} color={item.color} />
          ))}
          <Chip label="Matérias" icon="edit" onPress={() => router.push('/subjects')} />
        </ScrollView>

        {selecting ? (
          <View style={styles.list}>
            {filtered.map((task) => {
              const isSelected = selected.includes(task.id);
              const locked = task.source === 'group' && task.created_by !== user?.id;
              return (
                <Pressable key={task.id} onPress={() => toggleSelect(task.id)} accessibilityRole="checkbox" accessibilityState={{ checked: isSelected }} accessibilityLabel={task.title}
                  style={[styles.selectRow, { backgroundColor: isSelected ? colors.primarySoft : colors.surface, borderColor: isSelected ? colors.primary : colors.border }]}>
                  <View style={[styles.box, { borderColor: isSelected ? colors.primary : colors.borderStrong, backgroundColor: isSelected ? colors.primary : 'transparent' }]}>
                    {isSelected && <Icon name="check" size={14} color={colors.onPrimary} />}
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text variant="bodyStrong" numberOfLines={1}>{task.title}</Text>
                    <View style={styles.meta}>
                      {task.kind !== 'tarefa' && <KindBadge kind={task.kind} />}
                      <Text variant="small" tone="muted" numeric>{relativeDateLabel(task.due_date)}</Text>
                      {locked && <Text variant="small" tone="muted">· turma</Text>}
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ) : (
          groups.map((group) => (
            <TaskSection key={group.title} title={group.title.charAt(0).toUpperCase() + group.title.slice(1)} tasks={group.items} tone={group.title === 'Atrasadas' ? 'danger' : 'default'} />
          ))
        )}

        {filtered.length === 0 && (
          <Card style={styles.empty}>
            <Text variant="heading" center>{query ? 'Nada encontrado' : status === 'pendentes' ? 'Nenhuma pendência aqui' : 'Nada concluído ainda'}</Text>
            <Text tone="secondary" center>
              {query ? 'Tente outra palavra ou limpe os filtros.' : status === 'pendentes' ? 'Toque no + para adicionar uma prova, um trabalho ou uma tarefa.' : 'Quando você concluir algo, aparece aqui.'}
            </Text>
          </Card>
        )}
      </Screen>

      {selecting ? (
        <View style={[styles.bulkBar, { backgroundColor: colors.surface, borderColor: colors.border, bottom: insets.bottom + 88 }]}>
          <Text variant="smallStrong" weight="semibold" numeric>{selected.length} {selected.length === 1 ? 'selecionada' : 'selecionadas'}</Text>
          <View style={styles.bulkActions}>
          <Button label="Concluir" size="md" icon="check" onPress={() => runBulk('complete')} disabled={!selected.length} style={styles.flex} />
          <Button label="Amanhã" size="md" variant="secondary" onPress={() => runBulk('postpone')} disabled={!selected.length} style={styles.flex} />
          <Pressable onPress={() => runBulk('delete')} disabled={!selected.length} accessibilityRole="button" accessibilityLabel="Excluir selecionadas"
            style={[styles.iconBtn, { backgroundColor: colors.dangerSoft, opacity: selected.length ? 1 : 0.5 }]}>
            <Icon name="trash" size={18} color={colors.danger} />
          </Pressable>
          </View>
        </View>
      ) : (
        <Pressable
          onPress={() => router.push('/task/new')}
          accessibilityRole="button"
          accessibilityLabel="Nova tarefa"
          style={({ pressed }) => [styles.fab, { backgroundColor: pressed ? colors.primaryPressed : colors.primary, bottom: insets.bottom + 96 }]}>
          <Icon name="add" size={28} color={colors.onPrimary} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  search: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.md, minHeight: touchTarget + 4 },
  searchInput: { flex: 1, fontSize: 16, fontFamily: fonts.regular, paddingVertical: spacing.sm, ...(Platform.OS === 'web' ? { outlineStyle: 'none' as never } : null) },
  segment: { flexDirection: 'row', padding: 4, borderRadius: radius.md },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius.sm },
  chipScroll: { flexGrow: 0 },
  chips: { gap: spacing.sm, paddingRight: spacing.xl, alignItems: 'center' },
  list: { gap: spacing.sm },
  selectRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, minHeight: 60 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  empty: { gap: spacing.sm, paddingVertical: spacing.xl },
  fab: { position: 'absolute', right: spacing.xl, width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', elevation: 6, boxShadow: '0 10px 24px -6px rgba(79,70,229,0.45)' },
  bulkBar: { position: 'absolute', left: spacing.lg, right: spacing.lg, gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, boxShadow: '0 8px 24px rgba(0,0,0,0.12)' },
  bulkActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  iconBtn: { width: touchTarget, height: touchTarget, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});
