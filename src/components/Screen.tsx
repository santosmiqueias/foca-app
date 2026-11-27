import { forwardRef, type ReactNode } from 'react';
import { Platform, RefreshControl, ScrollView, StyleSheet, View, type ScrollViewInstance, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing, useAppTheme } from '@/theme';

interface Props {
  children: ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  contentStyle?: ViewStyle;
}

/** Tela padrão: respeita as áreas seguras, fundo do tema e largura máxima confortável. */
export const Screen = forwardRef<ScrollViewInstance, Props>(function Screen({ children, scroll = true, refreshing, onRefresh, contentStyle }, ref) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  // Na web as abas ficam no topo; no celular, embaixo.
  const padding = { paddingTop: insets.top + spacing.lg + (Platform.OS === 'web' ? 64 : 0), paddingBottom: insets.bottom + 120 };

  if (!scroll) return <View style={[styles.base, { backgroundColor: colors.background }, padding, contentStyle]}>{children}</View>;
  return (
    <ScrollView
      ref={ref}
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.base, padding, contentStyle]}
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} /> : undefined}>
      {children}
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  base: { flexGrow: 1, paddingHorizontal: spacing.xl, gap: spacing.xl, width: '100%', maxWidth: 640, alignSelf: 'center' },
});
