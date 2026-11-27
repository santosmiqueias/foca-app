import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { radius, spacing, touchTarget, useAppTheme } from '@/theme';
import { Icon, Text } from './ui';

/** Atalho para o Modo Foco: único bloco em verde-água da tela, o ponto de cor de marca. */
export function FocusCard({ minutesToday, streak, goal, suggestion }: { minutesToday: number; streak: number; goal?: number; suggestion?: { id: string; title: string } }) {
  const { colors } = useAppTheme();
  const title = minutesToday > 0 ? `${minutesToday}${goal ? ` de ${goal}` : ''} min de foco hoje` : suggestion ? `Focar em: ${suggestion.title}` : 'Comece uma sessão de foco';
  const subtitle = streak > 0 ? `Sequência de ${streak} ${streak === 1 ? 'dia' : 'dias'}` : '25 minutos concentrado, 5 de pausa';

  return (
    <Pressable
      onPress={() => router.navigate(suggestion ? { pathname: '/(tabs)/focus', params: { taskId: suggestion.id } } : '/(tabs)/focus')}
      accessibilityRole="button"
      accessibilityLabel={`Modo foco. ${title}. ${subtitle}.`}
      accessibilityHint="Abre o Modo Foco"
      style={({ pressed }) => [styles.card, { backgroundColor: colors.focusSoft, opacity: pressed ? 0.85 : 1 }]}>
      <View style={[styles.icon, { backgroundColor: colors.focus }]}>
        <Icon name="focus" size={20} color={colors.onFocus} />
      </View>
      <View style={styles.body}>
        <Text variant="caption" weight="semibold" style={{ color: colors.onFocusSoft }}>MODO FOCO</Text>
        <Text variant="bodyStrong" numeric numberOfLines={2} style={{ color: colors.text }}>{title}</Text>
        <View style={styles.streak}>
          {streak > 0 && <Icon name="fire" size={12} color={colors.onFocusSoft} />}
          <Text variant="small" numeric style={{ color: colors.onFocusSoft }}>{subtitle}</Text>
        </View>
      </View>
      <View style={[styles.go, { backgroundColor: colors.focus }]}>
        <Icon name="play" size={16} color={colors.onFocus} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg },
  icon: { width: touchTarget, height: touchTarget, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 2 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  go: { width: touchTarget, height: touchTarget, borderRadius: touchTarget / 2, alignItems: 'center', justifyContent: 'center' },
});
