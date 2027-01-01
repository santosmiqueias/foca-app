import { router } from 'expo-router';
import { memo, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import ReanimatedSwipeable, { SwipeDirection, type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { interpolate, interpolateColor, useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { daysUntil, dueInfo, kindLabels, relativeDateLabel } from '@/lib/dates';
import type { Task } from '@/lib/types';
import { motion, radius, spacing, tabular, touchTarget, useAppTheme } from '@/theme';
import { KindBadge } from './KindBadge';
import { Icon, Text } from './ui';

interface Props {
  task: Task;
  onToggle: (task: Task) => void;
  onPostpone?: (task: Task) => void;
  onDelete?: (task: Task) => void;
  showDate?: boolean;
  subjectColor?: string;
  pinned?: boolean;
}

const ACTION_WIDTH = 76;

export const TaskRow = memo(function TaskRow({ task, onToggle, onPostpone, onDelete, showDate = true, subjectColor, pinned }: Props) {
  const { colors } = useAppTheme();
  const swipeRef = useRef<SwipeableMethods>(null);
  const done = useSharedValue(task.done ? 1 : 0);

  useEffect(() => {
    done.value = withSpring(task.done ? 1 : 0, motion.spring);
  }, [task.done, done]);

  const due = dueInfo(task.due_date, task.done);
  const overdue = due.tone === 'overdue';
  const today = due.tone === 'today';
  const time = task.due_time ? ` · ${task.due_time}` : '';
  const dateText = (overdue ? due.label : today ? 'Vence hoje' : relativeDateLabel(task.due_date)) + time;
  const dateColor = overdue ? colors.danger : today ? colors.warning : colors.textMuted;
  const canPostpone = !!onPostpone && !task.done && daysUntil(task.due_date) < 1;

  const boxStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(done.value, [0, 1], [colors.surface, colors.primary]),
    borderColor: interpolateColor(done.value, [0, 1], [overdue ? colors.danger : colors.borderStrong, colors.primary]),
  }));
  const checkStyle = useAnimatedStyle(() => ({
    opacity: done.value,
    transform: [{ scale: interpolate(done.value, [0, 1], [0.4, 1]) }],
  }));
  const bodyStyle = useAnimatedStyle(() => ({ opacity: interpolate(done.value, [0, 1], [1, 0.55]) }));

  const a11yActions = [
    { name: 'toggle', label: task.done ? 'Reabrir' : 'Concluir' },
    ...(canPostpone ? [{ name: 'postpone', label: 'Adiar para amanhã' }] : []),
    ...(onDelete ? [{ name: 'delete', label: 'Excluir' }] : []),
  ];

  // Faixa de marca-texto na cor do tipo (prova rosa, trabalho laranja, tarefa amarelo); apagada quando concluída.
  const stripe = task.done ? colors.border : { prova: colors.kindProvaStripe, trabalho: colors.kindTrabalhoStripe, tarefa: colors.kindTarefaStripe }[task.kind];

  return (
    <ReanimatedSwipeable
      ref={swipeRef}
      friction={1.6}
      leftThreshold={ACTION_WIDTH * 0.8}
      rightThreshold={ACTION_WIDTH * 0.5}
      overshootLeft={false}
      overshootRight={false}
      containerStyle={styles.swipeContainer}
      renderLeftActions={(progress) => (
        <SwipeAction progress={progress} side="left" color={task.done ? colors.surfaceAlt : colors.primary}
          fg={task.done ? colors.text : colors.onPrimary} icon={task.done ? 'reset' : 'check'} label={task.done ? 'Reabrir' : 'Concluir'} />
      )}
      renderRightActions={onDelete || canPostpone ? (progress) => (
        <View style={styles.rightActions}>
          {canPostpone && (
            <ActionButton label="Amanhã" icon="postpone" bg={colors.surfaceAlt} fg={colors.text} progress={progress}
              onPress={() => { swipeRef.current?.close(); onPostpone?.(task); }} />
          )}
          {onDelete && (
            <ActionButton label="Excluir" icon="trash" bg={colors.dangerSoft} fg={colors.danger} progress={progress}
              onPress={() => { swipeRef.current?.close(); onDelete(task); }} />
          )}
        </View>
      ) : undefined}
      onSwipeableOpen={(direction) => {
        // Deslizar para a direita (abre as ações da esquerda) conclui ou reabre direto.
        if (direction === SwipeDirection.RIGHT) {
          swipeRef.current?.close();
          onToggle(task);
        }
      }}>
      <Pressable
        onPress={() => router.push({ pathname: '/task/[id]', params: { id: task.id } })}
        accessibilityRole="button"
        accessibilityLabel={`${kindLabels[task.kind]}: ${task.title}${task.subject ? `, ${task.subject}` : ''}. ${task.done ? 'Concluída' : dateText}.${task.remind && !task.done ? ' Lembrete ativado.' : ''}`}
        accessibilityHint="Toque para editar. Deslize para concluir, adiar ou excluir."
        accessibilityActions={a11yActions}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'toggle') onToggle(task);
          if (event.nativeEvent.actionName === 'postpone') onPostpone?.(task);
          if (event.nativeEvent.actionName === 'delete') onDelete?.(task);
        }}
        style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.surfaceAlt : colors.surface, borderColor: colors.border, borderLeftColor: stripe }]}>
        <Pressable
          onPress={() => onToggle(task)}
          hitSlop={8}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: task.done }}
          accessibilityLabel={task.done ? `Reabrir ${task.title}` : `Concluir ${task.title}`}
          style={styles.checkHit}>
          <Animated.View style={[styles.check, boxStyle]}>
            <Animated.View style={checkStyle}>
              <Icon name="check" size={14} color={colors.onPrimary} />
            </Animated.View>
          </Animated.View>
        </Pressable>

        <Animated.View style={[styles.body, bodyStyle]}>
          <View style={styles.titleRow}>
            {pinned && !task.done && <Icon name="bolt" size={14} color={colors.text} />}
            <Text variant="bodyStrong" numberOfLines={2} style={[styles.title, task.done && { textDecorationLine: 'line-through', color: colors.textMuted }]}>
              {task.title}
            </Text>
          </View>
          <View style={styles.meta}>
            {task.kind !== 'tarefa' && <KindBadge kind={task.kind} />}
            {task.subject ? (
              <View style={styles.subjectWrap}>
                {subjectColor && <View style={[styles.subjectDot, { backgroundColor: subjectColor }]} />}
                <Text variant="small" tone="secondary" numberOfLines={1} style={styles.subject}>{task.subject}</Text>
              </View>
            ) : null}
            {task.source === 'group' && (
              <View style={styles.subjectWrap}>
                <Icon name="user" size={12} color={colors.textMuted} />
                <Text variant="small" tone="muted" numberOfLines={1} style={styles.subject}>{task.group_name ?? 'Turma'}</Text>
              </View>
            )}
            {showDate === false && task.due_time && !task.done ? <Text variant="small" tone="muted" numeric>{task.due_time}</Text> : null}
            {showDate && !task.done && (
              <View style={styles.date}>
                {overdue && <Icon name="alert" size={12} color={dateColor} />}
                <Text variant="small" weight={overdue || today ? 'semibold' : 'regular'} style={[{ color: dateColor }, tabular]}>{dateText}</Text>
              </View>
            )}
            {task.remind && !task.done && <Icon name="bell" size={12} color={colors.textMuted} />}
          </View>
        </Animated.View>
      </Pressable>
    </ReanimatedSwipeable>
  );
});

function SwipeAction({ progress, side, color, fg, icon, label }: {
  progress: SharedValue<number>; side: 'left' | 'right'; color: string; fg: string; icon: 'check' | 'reset'; label: string;
}) {
  const style = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0, 0.5, 1], [0, 0.6, 1]) }));
  return (
    <Animated.View style={[styles.leftAction, { backgroundColor: color, alignItems: side === 'left' ? 'flex-start' : 'flex-end' }, style]}>
      <View style={styles.leftActionInner}>
        <Icon name={icon} size={18} color={fg} />
        <Text variant="smallStrong" style={{ color: fg }}>{label}</Text>
      </View>
    </Animated.View>
  );
}

function ActionButton({ label, icon, bg, fg, onPress, progress }: {
  label: string; icon: 'postpone' | 'trash'; bg: string; fg: string; onPress: () => void; progress: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => ({ opacity: withTiming(progress.value > 0.1 ? 1 : 0, { duration: motion.fast }) }));
  return (
    <Animated.View style={style}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
        style={({ pressed }) => [styles.actionButton, { backgroundColor: bg, opacity: pressed ? 0.8 : 1 }]}>
        <Icon name={icon} size={18} color={fg} />
        <Text variant="caption" style={{ color: fg }}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  swipeContainer: { borderRadius: radius.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md, paddingRight: spacing.lg, paddingLeft: spacing.xs, borderRadius: radius.md, borderWidth: 1, borderLeftWidth: 5 },
  checkHit: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  check: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 6 },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: spacing.sm, rowGap: 4 },
  subject: { maxWidth: 160 },
  subjectWrap: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  subjectDot: { width: 7, height: 7, borderRadius: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { flexShrink: 1 },
  date: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  leftAction: { flex: 1, justifyContent: 'center', borderRadius: radius.md, marginRight: -radius.md, paddingLeft: spacing.lg },
  leftActionInner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rightActions: { flexDirection: 'row', gap: spacing.xs, paddingLeft: spacing.sm },
  actionButton: { width: ACTION_WIDTH, height: '100%', minHeight: 64, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 4 },
});
