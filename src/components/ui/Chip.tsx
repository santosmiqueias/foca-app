import * as Haptics from 'expo-haptics';
import { Platform, Pressable, StyleSheet } from 'react-native';
import { radius, spacing, useAppTheme } from '@/theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

interface ChipProps {
  label: string;
  selected?: boolean;
  onPress: () => void;
  icon?: IconName;
  /** Cor de destaque quando selecionado (padrão: azul de caneta, `primary`). */
  color?: string;
  accessibilityHint?: string;
}

export function Chip({ label, selected, onPress, icon, color, accessibilityHint }: ChipProps) {
  const { colors } = useAppTheme();
  const accent = color ?? colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ selected: !!selected }}
      hitSlop={{ top: 6, bottom: 6 }}
      onPress={() => {
        if (Platform.OS !== 'web') Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? accent : pressed ? colors.surfaceAlt : colors.surface,
          borderColor: selected ? accent : colors.border,
        },
      ]}>
      {icon && <Icon name={icon} size={14} color={selected ? colors.onPrimary : colors.textSecondary} />}
      <Text variant="smallStrong" style={{ color: selected ? colors.onPrimary : colors.text }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.md, minHeight: 36, borderRadius: radius.pill, borderWidth: 1 },
});
