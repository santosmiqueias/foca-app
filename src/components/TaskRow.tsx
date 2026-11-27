import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { memo } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { dueInfo, kindLabels, shortDateLabel } from '@/lib/dates';
import type { Task } from '@/lib/types';
import { radius, spacing, useAppTheme } from '@/theme';
import { Icon, Text } from './ui';

interface Props {
  task: Task;
  onToggle: (task: Task) => void;
  showDate?: boolean;
}

export const TaskRow = memo(function TaskRow({ task, onToggle, showDate = true }: Props) {
  const { colors } = useAppTheme();
  const due = dueInfo(task.due_date, task.done);
  const toneColor = { overdue: colors.danger, today: colors.warning, soon: colors.warning, later: colors.textMuted, done: colors.success }[due.tone];
  const kindColor = { prova: colors.danger, trabalho: colors.info, tarefa: colors.textSecondary }[task.kind];
  const kindBg = { prova: colors.dangerSoft, trabalho: colors.infoSoft, tarefa: colors.surfaceAlt }[task.kind];

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/task/[id]', params: { id: task.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${kindLabels[task.kind]}: ${task.title}. ${due.label}.`}
      accessibilityHint="Toque para editar"
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.surfaceAlt : colors.surface, borderColor: colors.border }]}>
      <Pressable
        hitSlop={10}
        onPress={() => {
          if (Platform.OS !== 'web') Haptics.notificationAsync(task.done ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success);
          onToggle(task);
        }}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: task.done }}
        accessibilityLabel={task.done ? 'Marcar como pendente' : 'Marcar como concluída'}
        style={[styles.check, { borderColor: task.done ? colors.success : colors.border, backgroundColor: task.done ? colors.success : 'transparent' }]}>
        {task.done && <Icon name="check" size={14} color="#fff" />}
      </Pressable>

      <View style={styles.body}>
        <Text variant="bodyStrong" numberOfLines={2} style={task.done && { textDecorationLine: 'line-through', color: colors.textMuted }}>
          {task.title}
        </Text>
        <View style={styles.meta}>
          {task.kind !== 'tarefa' && (
            <View style={[styles.badge, { backgroundColor: kindBg }]}>
              <Text variant="caption" style={{ color: kindColor }}>{kindLabels[task.kind].toUpperCase()}</Text>
            </View>
          )}
          {task.subject ? <Text variant="small" tone="secondary" numberOfLines={1} style={styles.subject}>{task.subject}</Text> : null}
          {showDate && (
            <Text variant="small" style={{ color: toneColor, fontWeight: '600' }}>
              {due.tone === 'later' ? shortDateLabel(task.due_date) : due.label}
            </Text>
          )}
          {task.remind && !task.done && <Icon name="bell" size={12} color={colors.textMuted} />}
        </View>
      </View>
      <Icon name="chevron" size={14} color={colors.textMuted} />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: radius.md, borderWidth: 1 },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 4 },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  badge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  subject: { maxWidth: 160 },
});
