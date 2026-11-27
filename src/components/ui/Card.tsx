import { StyleSheet, View, type ViewProps } from 'react-native';
import { radius, spacing, useAppTheme } from '@/theme';

interface CardProps extends ViewProps {
  variant?: 'outlined' | 'soft';
}

export function Card({ style, variant = 'outlined', ...props }: CardProps) {
  const { colors, shadows } = useAppTheme();
  const look = variant === 'soft'
    ? { backgroundColor: colors.surfaceAlt, borderColor: colors.surfaceAlt }
    : { backgroundColor: colors.surface, borderColor: colors.border, ...shadows.sm };
  return <View style={[styles.card, look, style]} {...props} />;
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.lg },
});
