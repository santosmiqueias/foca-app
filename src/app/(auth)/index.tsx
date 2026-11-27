import * as AppleAuthentication from 'expo-apple-authentication';
import { Link, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppleMark, GoogleMark } from '@/components/BrandMarks';
import { Icon, Text } from '@/components/ui';
import { friendlyAuthError, signInWithApple, signInWithGoogle } from '@/lib/auth';
import { radius, spacing, useAppTheme } from '@/theme';

type Provider = 'apple' | 'google';

export default function Welcome() {
  const { colors, dark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState<Provider | null>(null);
  const [error, setError] = useState('');
  const [nativeApple, setNativeApple] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'ios') AppleAuthentication.isAvailableAsync().then(setNativeApple).catch(() => setNativeApple(false));
  }, []);

  async function run(provider: Provider) {
    setError('');
    setBusy(provider);
    try {
      await (provider === 'apple' ? signInWithApple() : signInWithGoogle());
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={[styles.wrap, { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl }]}>
      <View style={styles.hero}>
        <View style={[styles.logo, { backgroundColor: colors.primary }]}>
          <Icon name="check" size={34} color="#fff" />
        </View>
        <Text variant="hero" center>Estude sem se perder.</Text>
        <Text tone="secondary" center style={styles.subtitle}>
          Provas, trabalhos e tarefas num lugar só, com lembretes na hora certa e um modo foco para render mais.
        </Text>
        <View style={styles.bullets}>
          {[
            ['bolt', 'Crie uma tarefa digitando uma frase'],
            ['bell', 'Lembrete na véspera e no dia'],
            ['fire', 'Pomodoro com sequência de dias'],
          ].map(([icon, label]) => (
            <View key={label} style={styles.bullet}>
              <View style={[styles.bulletIcon, { backgroundColor: colors.primarySoft }]}>
                <Icon name={icon as 'bolt'} size={16} color={colors.primary} />
              </View>
              <Text variant="small" tone="secondary">{label}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.actions}>
        {nativeApple ? (
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={dark ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
            cornerRadius={radius.md}
            style={styles.appleButton}
            onPress={() => run('apple')}
          />
        ) : (
          <SocialButton label="Continuar com Apple" busy={busy === 'apple'} disabled={!!busy} onPress={() => run('apple')}
            icon={<AppleMark size={20} color={dark ? '#000' : '#fff'} />} background={dark ? '#fff' : '#000'} foreground={dark ? '#000' : '#fff'} />
        )}
        <SocialButton label="Continuar com Google" busy={busy === 'google'} disabled={!!busy} onPress={() => run('google')}
          icon={<GoogleMark size={20} />} background={colors.surface} foreground={colors.text} border={colors.border} />
        <SocialButton label="Continuar com e-mail" disabled={!!busy} onPress={() => router.push('/(auth)/email')}
          icon={<Icon name="mail" size={18} color={colors.primary} />} background={colors.primarySoft} foreground={colors.primary} />

        {error ? <Text variant="small" tone="danger" center accessibilityLiveRegion="polite">{error}</Text> : null}

        <View style={styles.passwordRow}>
          <Text variant="small" tone="secondary">Prefere senha?</Text>
          <Link href={{ pathname: '/(auth)/password', params: { mode: 'signup' } }} asChild>
            <Pressable hitSlop={8}><Text variant="small" tone="primary" style={styles.link}>Criar conta</Text></Pressable>
          </Link>
          <Text variant="small" tone="muted">ou</Text>
          <Link href={{ pathname: '/(auth)/password', params: { mode: 'signin' } }} asChild>
            <Pressable hitSlop={8}><Text variant="small" tone="primary" style={styles.link}>Entrar</Text></Pressable>
          </Link>
        </View>
        <Text variant="caption" tone="muted" center style={styles.legal}>
          Ao continuar, você concorda com os Termos de Uso e a Política de Privacidade.
        </Text>
      </View>
    </ScrollView>
  );
}

function SocialButton(props: { label: string; icon: React.ReactNode; onPress: () => void; background: string; foreground: string; border?: string; busy?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      accessibilityState={{ disabled: !!props.disabled, busy: !!props.busy }}
      disabled={props.disabled}
      onPress={props.onPress}
      style={({ pressed }) => [
        styles.social,
        { backgroundColor: props.background, borderColor: props.border ?? props.background, opacity: props.disabled && !props.busy ? 0.6 : pressed ? 0.85 : 1 },
      ]}>
      {props.icon}
      <Text variant="bodyStrong" style={{ color: props.foreground }}>{props.busy ? 'Conectando…' : props.label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 1, paddingHorizontal: spacing.xl, justifyContent: 'space-between', gap: spacing.xxl, width: '100%', maxWidth: 520, alignSelf: 'center' },
  hero: { alignItems: 'center', gap: spacing.lg, marginTop: spacing.md },
  logo: { width: 72, height: 72, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  subtitle: { maxWidth: 340 },
  bullets: { gap: spacing.md, marginTop: spacing.md, alignSelf: 'stretch', paddingHorizontal: spacing.lg },
  bullet: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  bulletIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  actions: { gap: spacing.md },
  appleButton: { height: 54, width: '100%' },
  social: { minHeight: 54, borderRadius: radius.md, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  passwordRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: spacing.sm },
  link: { fontWeight: '700' },
  legal: { fontWeight: '500', letterSpacing: 0, marginTop: spacing.sm },
});
