import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SetupNotice } from '@/components/SetupNotice';
import { isSupabaseConfigured } from '@/lib/supabase';
import { AuthProvider, useAuth } from '@/providers/AuthProvider';
import { DataProvider } from '@/providers/DataProvider';
import { UndoProvider } from '@/providers/UndoProvider';
import { useAppTheme } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

function RootNavigator() {
  const { session, loading } = useAuth();
  const { colors } = useAppTheme();

  useEffect(() => {
    if (!loading) SplashScreen.hideAsync().catch(() => undefined);
  }, [loading]);

  if (loading) return null;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="task/new" options={{ presentation: 'modal', headerShown: false }} />
        <Stack.Screen name="task/[id]" options={{ presentation: 'modal', headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const { dark } = useAppTheme();
  return (
    <ThemeProvider value={dark ? DarkTheme : DefaultTheme}>
      <SafeAreaProvider>
        <StatusBar style={dark ? 'light' : 'dark'} />
        {isSupabaseConfigured ? (
          <AuthProvider>
            <DataProvider>
              <UndoProvider>
                <RootNavigator />
              </UndoProvider>
            </DataProvider>
          </AuthProvider>
        ) : (
          <SetupNotice />
        )}
      </SafeAreaProvider>
    </ThemeProvider>
  );
}
