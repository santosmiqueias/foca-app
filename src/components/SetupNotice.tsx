import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing, useAppTheme } from '@/theme';
import { Card, Icon, Text } from './ui';

/** Aparece só em desenvolvimento, quando o arquivo .env ainda não tem as chaves do Supabase. */
export function SetupNotice() {
  const { colors } = useAppTheme();
  useEffect(() => { SplashScreen.hideAsync().catch(() => undefined); }, []);
  return (
    <View style={[styles.wrap, { backgroundColor: colors.background }]}>
      <Card style={styles.card}>
        <Icon name="alert" size={28} color={colors.warning} />
        <Text variant="title">Falta configurar o Supabase</Text>
        <Text tone="secondary">Copie o arquivo .env.example para .env, preencha EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_KEY e reinicie com npx expo start.</Text>
        <Text variant="small" tone="muted">O passo a passo completo está no README do projeto.</Text>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'center', padding: spacing.xl },
  card: { gap: spacing.md, maxWidth: 520, alignSelf: 'center' },
});
