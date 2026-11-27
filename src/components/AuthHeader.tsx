import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { spacing, useAppTheme } from '@/theme';
import { Icon, Text } from './ui';

export function AuthHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.wrap}>
      <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Voltar"
        style={[styles.back, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Icon name="back" size={18} color={colors.text} />
      </Pressable>
      <Text variant="title">{title}</Text>
      {subtitle ? <Text tone="secondary">{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  back: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
});
