import { StyleSheet, View } from 'react-native';
import { kindLabels } from '@/lib/dates';
import type { TaskKind } from '@/lib/types';
import { radius, useAppTheme } from '@/theme';
import { Icon, Text, type IconName } from './ui';

const kindIcons: Record<TaskKind, IconName> = { prova: 'school', trabalho: 'note', tarefa: 'checkOutline' };

/** Tipo da tarefa: prova = preenchido, trabalho = contornado, tarefa = neutro suave. Sempre com ícone + rótulo. */
export function KindBadge({ kind }: { kind: TaskKind }) {
  const { colors } = useAppTheme();
  const look = {
    prova: { bg: colors.kindProvaBg, fg: colors.kindProvaFg, border: colors.kindProvaBorder },
    trabalho: { bg: colors.kindTrabalhoBg, fg: colors.kindTrabalhoFg, border: colors.kindTrabalhoBorder },
    tarefa: { bg: colors.kindTarefaBg, fg: colors.kindTarefaFg, border: colors.kindTarefaBorder },
  }[kind];
  return (
    <View style={[styles.badge, { backgroundColor: look.bg, borderColor: look.border }]} accessibilityLabel={kindLabels[kind]}>
      <Icon name={kindIcons[kind]} size={11} color={look.fg} />
      <Text variant="caption" style={{ color: look.fg }}>{kindLabels[kind]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 7, paddingVertical: 2, borderRadius: radius.pill, borderWidth: 1 },
});
