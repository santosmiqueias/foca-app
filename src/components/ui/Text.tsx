import { Text as RNText, type TextProps } from 'react-native';
import { fonts, tabular, type, useAppTheme, type FontWeightName } from '@/theme';

type Variant = keyof typeof type;
type Tone = 'default' | 'secondary' | 'muted' | 'primary' | 'danger' | 'success' | 'warning' | 'focus' | 'onPrimary';

interface Props extends TextProps {
  variant?: Variant;
  tone?: Tone;
  weight?: FontWeightName;
  numeric?: boolean;
  center?: boolean;
}

export function Text({ variant = 'body', tone = 'default', weight, numeric, center, style, ...props }: Props) {
  const { colors } = useAppTheme();
  const color = {
    default: colors.text,
    secondary: colors.textSecondary,
    muted: colors.textMuted,
    primary: colors.primary,
    danger: colors.danger,
    success: colors.success,
    warning: colors.warning,
    focus: colors.onFocusSoft,
    onPrimary: colors.onPrimary,
  }[tone];
  return (
    <RNText
      style={[type[variant], { color }, weight && { fontFamily: fonts[weight] }, numeric && tabular, center && { textAlign: 'center' }, style]}
      {...props}
    />
  );
}
