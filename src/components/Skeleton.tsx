import { useEffect } from 'react';
import { StyleSheet, View, type DimensionValue } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { radius, spacing, useAppTheme } from '@/theme';

/** Bloco cinza que pulsa suavemente (respeita "reduzir movimento"). */
export function SkeletonBlock({ width = '100%', height = 16, rounded = radius.sm }: { width?: DimensionValue; height?: number; rounded?: number }) {
  const { colors } = useAppTheme();
  const reduced = useReducedMotion();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (!reduced) opacity.value = withRepeat(withTiming(0.45, { duration: 800 }), -1, true);
  }, [opacity, reduced]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[{ width, height, borderRadius: rounded, backgroundColor: colors.skeleton }, style]} />;
}

/** Esqueleto da tela Hoje enquanto o primeiro carregamento acontece. */
export function TodaySkeleton() {
  const { colors } = useAppTheme();
  return (
    <View style={styles.wrap} accessibilityLabel="Carregando suas tarefas" accessibilityRole="progressbar">
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <SkeletonBlock width={64} height={64} rounded={32} />
        <View style={styles.statsRow}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={styles.stat}><SkeletonBlock width={28} height={24} /><SkeletonBlock width={52} height={10} /></View>
          ))}
        </View>
      </View>
      <SkeletonBlock width={120} height={14} />
      {[0, 1, 2].map((i) => (
        <View key={i} style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <SkeletonBlock width={24} height={24} rounded={12} />
          <View style={{ flex: 1, gap: spacing.sm }}>
            <SkeletonBlock width={i === 1 ? '55%' : '75%'} height={16} />
            <SkeletonBlock width="40%" height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1 },
  statsRow: { flex: 1, flexDirection: 'row', justifyContent: 'space-around' },
  stat: { alignItems: 'center', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: radius.md, borderWidth: 1 },
});
