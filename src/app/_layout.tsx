import '@/global.css';
// Só as 5 variações usadas (importar o pacote inteiro publicava as 18 na web).
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Inter_800ExtraBold } from '@expo-google-fonts/inter/800ExtraBold';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SetupNotice } from '@/components/SetupNotice';
import { Button, Icon, Text } from '@/components/ui';
import { reportError, track } from '@/lib/monitoring';
import { useNotificationResponse } from '@/lib/useNotificationResponse';
import { isSupabaseConfigured } from '@/lib/supabase';
import { AuthProvider, useAuth } from '@/providers/AuthProvider';
import { DataProvider } from '@/providers/DataProvider';
import { SettingsProvider, useSettings } from '@/providers/SettingsProvider';
import { UndoProvider } from '@/providers/UndoProvider';
import { spacing, ThemeOverrideContext, useAppTheme } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** Abre a tela certa ao tocar numa notificação (prazo, ritual do dia ou resumo semanal). */
function useNotificationRouting(enabled: boolean) {
  const response = useNotificationResponse();
  useEffect(() => {
    if (!enabled || !response || Platform.OS === 'web') return;
    const data = response.notification.request.content.data as { kind?: string; taskId?: string | null } | undefined;
    track('reminder_opened', { kind: data?.kind ?? 'unknown' });
    if (data?.kind === 'ritual') router.push('/ritual');
    else if (data?.kind === 'weekly') router.push('/weekly');
    else if (data?.taskId) router.push({ pathname: '/task/[id]', params: { id: data.taskId } });
  }, [enabled, response]);
}

function RootNavigator({ fontsReady }: { fontsReady: boolean }) {
  const { session, loading } = useAuth();
  const { settings } = useSettings();
  const { colors } = useAppTheme();
  const ready = fontsReady && !loading;
  const needsOnboarding = !!session && !settings.onboarded;

  useNotificationRouting(ready && !!session && !needsOnboarding);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  if (!ready) return null;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={needsOnboarding}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={!!session && !needsOnboarding}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="task/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="task/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="ritual" options={{ presentation: 'modal' }} />
        <Stack.Screen name="weekly" options={{ presentation: 'modal' }} />
        <Stack.Screen name="groups" />
        <Stack.Screen name="subjects" />
      </Stack.Protected>
    </Stack>
  );
}

/** Aplica a preferência de tema (Perfil) e o tema de navegação. */
function ThemedShell({ children }: { children: ReactNode }) {
  const { settings } = useSettings();
  return (
    <ThemeOverrideContext.Provider value={settings.theme}>
      <NavTheme>{children}</NavTheme>
    </ThemeOverrideContext.Provider>
  );
}

function NavTheme({ children }: { children: ReactNode }) {
  const { dark, colors } = useAppTheme();
  const base = dark ? DarkTheme : DefaultTheme;
  const navTheme = { ...base, colors: { ...base.colors, background: colors.background, card: colors.surface, border: colors.border, primary: colors.primary, text: colors.text } };
  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <View style={{ flex: 1, backgroundColor: colors.background }}>{children}</View>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const { colors } = useAppTheme();
  const [fontsLoaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold });
  // Se a fonte falhar, segue com a fonte do sistema em vez de travar na abertura.
  const fontsReady = fontsLoaded || !!fontError;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <SafeAreaProvider>
        {isSupabaseConfigured ? (
          <AuthProvider>
            <SettingsProvider>
              <ThemedShell>
                <DataProvider>
                  <UndoProvider>
                    <RootNavigator fontsReady={fontsReady} />
                  </UndoProvider>
                </DataProvider>
              </ThemedShell>
            </SettingsProvider>
          </AuthProvider>
        ) : (
          <SetupNotice />
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** Tela amigável quando algo quebra: registra o erro e oferece tentar de novo (Expo Router). */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const { colors } = useAppTheme();
  useEffect(() => {
    reportError(error, { where: 'error-boundary' });
    SplashScreen.hideAsync().catch(() => undefined);
  }, [error]);
  return (
    <View style={[styles.error, { backgroundColor: colors.background }]}>
      <Icon name="alert" size={28} color={colors.warning} />
      <Text variant="title" center>Algo deu errado</Text>
      <Text tone="secondary" center>Já registramos o problema. Suas tarefas estão salvas no aparelho.</Text>
      <Button label="Tentar de novo" icon="reset" onPress={() => { void retry(); }} />
    </View>
  );
}

const styles = StyleSheet.create({
  error: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl },
});
