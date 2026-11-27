import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/ui';
import { radius, spacing, useAppTheme } from '@/theme';

interface Message {
  id: number;
  text: string;
  tone: 'default' | 'error';
  onUndo?: () => void;
}

interface UndoApi {
  show: (text: string, options?: { onUndo?: () => void; tone?: 'default' | 'error' }) => void;
}

const UndoContext = createContext<UndoApi>({ show: () => undefined });

/** Aviso flutuante no rodapé, com botão "Desfazer" quando a ação permitir. */
export function UndoProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<Message | null>(null);
  const [opacity] = useState(() => new Animated.Value(0));
  const insets = useSafeAreaInsets();
  const { colors, shadows } = useAppTheme();

  const show = useCallback<UndoApi['show']>((text, options) => {
    setMessage({ id: Date.now(), text, tone: options?.tone ?? 'default', onUndo: options?.onUndo });
  }, []);

  useEffect(() => {
    if (!message) return;
    Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    const timer = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }).start(() => setMessage(null));
    }, 4500);
    return () => clearTimeout(timer);
  }, [message, opacity]);

  return (
    <UndoContext.Provider value={{ show }}>
      {children}
      {message && (
        <Animated.View pointerEvents="box-none" style={[styles.host, { bottom: insets.bottom + 96, opacity }]}>
          <View
            style={[styles.toast, { backgroundColor: message.tone === 'error' ? colors.danger : colors.overlay }, shadows.md]}
            accessibilityLiveRegion="polite"
            accessibilityRole="alert">
            <Text variant="small" style={[styles.text, { color: message.tone === 'error' ? '#FFFFFF' : colors.onOverlay }]}>{message.text}</Text>
            {message.onUndo && (
              <Pressable onPress={() => { message.onUndo?.(); setMessage(null); }} hitSlop={12} accessibilityRole="button" accessibilityLabel="Desfazer"
                style={({ pressed }) => [styles.actionButton, { opacity: pressed ? 0.7 : 1 }]}>
                <Text variant="smallStrong" weight="semibold" style={[styles.action, { color: colors.onOverlay }]}>Desfazer</Text>
              </Pressable>
            )}
          </View>
        </Animated.View>
      )}
    </UndoContext.Provider>
  );
}

export function useUndo() {
  return useContext(UndoContext);
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: spacing.lg, right: spacing.lg, alignItems: 'center' },
  toast: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, paddingLeft: spacing.lg, paddingRight: spacing.sm, minHeight: 52, borderRadius: radius.md, maxWidth: 520, width: '100%' },
  text: { flex: 1 },
  actionButton: { minHeight: 44, paddingHorizontal: spacing.md, justifyContent: 'center' },
  action: { textDecorationLine: 'underline' },
});
