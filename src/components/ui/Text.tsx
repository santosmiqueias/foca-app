import { Text as RNText, type TextProps } from 'react-native';
import { type, useAppTheme } from '@/theme';

type Variant = keyof typeof type;
type Tone = 'default' | 'secondary' | 'muted' | 'primary' | 'danger' | 'success' | 'onPrimary';

interface Props extends TextProps {
  variant?: Variant;
  tone?: Tone;
  center?: boolean;
}

export function Text({ variant = 'body', tone = 'default', center, style, ...props }: Props) {
  const { colors } = useAppTheme();
  const color = {
    default: colors.text,
    secondary: colors.textSecondary,
    muted: colors.textMuted,
    primary: colors.primary,
    danger: colors.danger,
    success: colors.success,
    onPrimary: colors.onPrimary,
  }[tone];
  return <RNText style={[type[variant], { color }, center && { textAlign: 'center' }, style]} {...props} />;
}
