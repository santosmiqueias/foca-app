import { StyleSheet, View, type ViewProps } from 'react-native';
import { radius, spacing, useAppTheme } from '@/theme';

export function Card({ style, ...props }: ViewProps) {
  const { colors } = useAppTheme();
  return <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, style]} {...props} />;
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.lg },
});
