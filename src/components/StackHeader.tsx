import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { touchTarget, useAppTheme, spacing } from '@/theme';
import { Icon, Text } from './ui';

/** Cabeçalho das telas empilhadas e modais: voltar/fechar + título + ação opcional. */
export function StackHeader({ title, subtitle, modal, right }: { title: string; subtitle?: string; modal?: boolean; right?: ReactNode }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={8} accessibilityRole="button" accessibilityLabel={modal ? 'Fechar' : 'Voltar'}
          style={[styles.back, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Icon name={modal ? 'close' : 'back'} size={18} color={colors.text} />
        </Pressable>
        {right}
      </View>
      <Text variant="title" accessibilityRole="header">{title}</Text>
      {subtitle ? <Text tone="secondary">{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  back: { width: touchTarget, height: touchTarget, borderRadius: touchTarget / 2, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
