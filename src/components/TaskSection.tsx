import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import type { Task } from '@/lib/types';
import { useAuth } from '@/providers/AuthProvider';
import { useData } from '@/providers/DataProvider';
import { motion, spacing, useAppTheme } from '@/theme';
import { TaskRow } from './TaskRow';
import { useTaskActions } from './useTaskActions';
import { Icon, Text } from './ui';

interface Props {
  title: string;
  tasks: Task[];
  tone?: 'default' | 'danger';
  showDate?: boolean;
  hint?: string;
}

/** Bloco com título discreto, contador e as tarefas (com gestos e "Desfazer"). */
export function TaskSection({ title, tasks, tone = 'default', showDate = true, hint }: Props) {
  const { colors } = useAppTheme();
  const { toggle, postpone, remove } = useTaskActions();
  const { subjects, today } = useData();
  const { user } = useAuth();
  if (tasks.length === 0) return null;
  const danger = tone === 'danger';

  return (
    <View style={styles.section} accessibilityRole="list" accessibilityLabel={`${title}, ${tasks.length} ${tasks.length === 1 ? 'item' : 'itens'}`}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          {danger && <Icon name="alert" size={14} color={colors.danger} />}
          <Text variant="smallStrong" weight="semibold" tone={danger ? 'danger' : 'default'} accessibilityRole="header">{title}</Text>
          <Text variant="small" tone="muted" numeric>{tasks.length}</Text>
        </View>
        {hint ? <Text variant="caption" tone="muted">{hint}</Text> : null}
      </View>
      <View style={styles.list}>
        {tasks.map((task) => (
          <Animated.View key={task.id} entering={FadeIn.duration(motion.base)} exiting={FadeOut.duration(motion.fast)} layout={LinearTransition.duration(motion.base)}>
            <TaskRow task={task} onToggle={toggle} onPostpone={task.source === 'group' ? undefined : postpone}
              onDelete={task.source === 'group' && task.created_by !== user?.id ? undefined : remove} showDate={showDate}
              subjectColor={task.subject ? subjects.find((s) => s.name.toLowerCase() === task.subject?.toLowerCase())?.color : undefined}
              pinned={task.pinned_on === today} />
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  list: { gap: spacing.sm },
});
