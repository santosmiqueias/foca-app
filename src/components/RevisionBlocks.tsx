import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { daysUntil } from '@/lib/dates';
import type { StudyBlock, Task } from '@/lib/types';
import { useData } from '@/providers/DataProvider';
import { radius, spacing, touchTarget, useAppTheme } from '@/theme';
import { Icon, Text } from './ui';

/** Blocos de revisão do dia (plano automático das provas): um toque inicia o foco ligado à prova. */
export function RevisionBlocks({ blocks, tasks }: { blocks: StudyBlock[]; tasks: Task[] }) {
  const { colors } = useAppTheme();
  const { toggleBlock } = useData();
  if (blocks.length === 0) return null;

  return (
    <View style={styles.section} accessibilityRole="list" accessibilityLabel={`Revisões de hoje, ${blocks.length}`}>
      <View style={styles.header}>
        <Icon name="focus" size={14} color={colors.onFocusSoft} />
        <Text variant="smallStrong" weight="semibold" style={{ color: colors.onFocusSoft }} accessibilityRole="header">Revisões de hoje</Text>
        <Text variant="small" tone="muted" numeric>{blocks.length}</Text>
      </View>
      {blocks.map((block) => {
        const exam = tasks.find((t) => t.id === block.task_id);
        if (!exam) return null;
        const days = daysUntil(exam.due_date);
        return (
          <View key={block.id} style={[styles.row, { backgroundColor: colors.focusSoft }]}>
            <Pressable onPress={() => { if (Platform.OS !== 'web') Haptics.selectionAsync(); toggleBlock(block.id); }} hitSlop={6}
              accessibilityRole="checkbox" accessibilityState={{ checked: block.done }} accessibilityLabel={`Marcar revisão de ${exam.title} como feita`} style={styles.checkHit}>
              <View style={[styles.check, { borderColor: colors.focus }]} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong" numberOfLines={1}>Revisar {exam.subject ?? exam.title}</Text>
              <Text variant="small" style={{ color: colors.onFocusSoft }} numeric>
                {block.minutes} min · prova {days === 0 ? 'hoje' : days === 1 ? 'amanhã' : `em ${days} dias`}
              </Text>
            </View>
            <Pressable onPress={() => router.navigate({ pathname: '/(tabs)/focus', params: { taskId: exam.id, minutes: String(block.minutes), blockId: block.id } })}
              accessibilityRole="button" accessibilityLabel={`Começar revisão de ${exam.title}`}
              style={({ pressed }) => [styles.play, { backgroundColor: colors.focus, opacity: pressed ? 0.85 : 1 }]}>
              <Icon name="play" size={16} color={colors.onFocus} />
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, paddingLeft: spacing.xs, paddingRight: spacing.sm, borderRadius: radius.md },
  checkHit: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  check: { width: 22, height: 22, borderRadius: 11, borderWidth: 2 },
  play: { width: touchTarget, height: touchTarget, borderRadius: touchTarget / 2, alignItems: 'center', justifyContent: 'center' },
});
