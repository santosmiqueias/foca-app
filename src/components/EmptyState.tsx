import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { radius, spacing, useAppTheme } from '@/theme';
import { Button, Card, Icon, Text } from './ui';

interface Props {
  onExample: (text: string) => void;
}

const example = 'trabalho de história 20/12';

/** Nada pendente: reforça a conquista, ensina o QuickAdd com um exemplo tocável e leva ao Modo Foco. */
export function EmptyState({ onExample }: Props) {
  const { colors } = useAppTheme();
  return (
    <Card style={styles.card}>
      <View style={[styles.icon, { backgroundColor: colors.successSoft }]}>
        <Icon name="checkCircle" size={26} color={colors.success} />
      </View>
      <Text variant="heading" center accessibilityRole="header">Tudo em dia</Text>
      <Text tone="secondary" center style={styles.text}>
        Nada pendente para hoje nem para os próximos 7 dias. Aproveite para adiantar algo — toque no exemplo para começar:
      </Text>
      <Pressable onPress={() => onExample(example)} accessibilityRole="button" accessibilityLabel={`Usar exemplo: ${example}`}
        style={({ pressed }) => [styles.example, { borderColor: colors.border, backgroundColor: pressed ? colors.surfaceAlt : colors.surface }]}>
        <Icon name="bolt" size={14} color={colors.textSecondary} />
        <Text variant="smallStrong" tone="secondary">{example}</Text>
      </Pressable>
      <Button label="Fazer uma sessão de foco" icon="play" variant="focus" size="md" onPress={() => router.navigate('/(tabs)/focus')} style={styles.button} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  icon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  text: { maxWidth: 360 },
  example: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.lg, minHeight: 40 },
  button: { alignSelf: 'stretch', marginTop: spacing.sm },
});
