import { Pressable, StyleSheet, View } from 'react-native';
import { radius, spacing, useAppTheme } from '@/theme';
import { Icon, Text } from './ui';

/** Aviso discreto de sincronização: o app continua funcionando com o cache do aparelho. */
export function SyncBanner({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.banner, { backgroundColor: colors.surfaceAlt }]} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Icon name="cloudOff" size={16} color={colors.textSecondary} />
      <Text variant="small" tone="secondary" style={styles.text}>{message}</Text>
      <Pressable onPress={onRetry} hitSlop={12} accessibilityRole="button" accessibilityLabel="Tentar sincronizar de novo">
        <Text variant="smallStrong" weight="semibold">Tentar</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, minHeight: 44 },
  text: { flex: 1 },
});
