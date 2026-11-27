import { forwardRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from "react-native";
import { fonts, radius, spacing, useAppTheme } from '@/theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

interface InputProps extends TextInputProps {
  label?: string;
  icon?: IconName;
  error?: string;
  secure?: boolean;
}

export const Input = forwardRef<TextInputInstance, InputProps>(function Input({ label, icon, error, secure, style, ...props }, ref) {
  const { colors } = useAppTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);

  return (
    <View style={styles.wrap}>
      {label && <Text variant="caption" tone="secondary">{label.toUpperCase()}</Text>}
      <View
        style={[
          styles.field,
          { backgroundColor: colors.surface, borderColor: error ? colors.danger : focused ? colors.primary : colors.border },
        ]}>
        {icon && <Icon name={icon} size={18} color={focused ? colors.primary : colors.textMuted} />}
        <TextInput
          ref={ref}
          placeholderTextColor={colors.textMuted}
          secureTextEntry={secure && hidden}
          onFocus={(e) => { setFocused(true); props.onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); props.onBlur?.(e); }}
          style={[styles.input, { color: colors.text }, style]}
          accessibilityLabel={props.accessibilityLabel ?? label}
          {...props}
        />
        {secure && (
          <Pressable onPress={() => setHidden(!hidden)} hitSlop={12} accessibilityRole="button" accessibilityLabel={hidden ? 'Mostrar senha' : 'Ocultar senha'}>
            <Icon name={hidden ? 'eye' : 'eyeOff'} size={18} color={colors.textMuted} />
          </Pressable>
        )}
      </View>
      {error && <Text variant="small" tone="danger" accessibilityLiveRegion="polite">{error}</Text>}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  field: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 1.5, borderRadius: radius.md, paddingHorizontal: spacing.lg, minHeight: 54 },
  input: { flex: 1, fontSize: 16, fontFamily: fonts.regular, paddingVertical: spacing.md, ...(Platform.OS === 'web' ? { outlineStyle: 'none' as never } : null) },
});
