import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';
import { AuthHeader } from '@/components/AuthHeader';
import { Screen } from '@/components/Screen';
import { Button, Input, Text } from '@/components/ui';
import { friendlyAuthError, sendEmailCode, verifyEmailCode } from '@/lib/auth';
import { radius, spacing, useAppTheme } from '@/theme';

const CODE_LENGTH = 6;
const RESEND_SECONDS = 30;

export default function EmailLogin() {
  const { colors } = useAppTheme();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const codeRef = useRef<TextInputInstance>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const validEmail = /^\S+@\S+\.\S+$/.test(email.trim());

  async function send() {
    if (!validEmail) return setError('Digite um e-mail válido.');
    setBusy(true);
    setError('');
    try {
      await sendEmailCode(email.trim().toLowerCase());
      setStep('code');
      setCooldown(RESEND_SECONDS);
      setTimeout(() => codeRef.current?.focus(), 300);
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function verify(value = code) {
    if (value.length !== CODE_LENGTH) return;
    setBusy(true);
    setError('');
    try {
      await verifyEmailCode(email.trim().toLowerCase(), value);
    } catch (err) {
      setError(friendlyAuthError(err));
      setCode('');
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        {step === 'email' ? (
          <>
            <AuthHeader title="Entrar com e-mail" subtitle="Enviamos um código de 6 dígitos. Sem senha para lembrar." />
            <Input label="E-mail" icon="mail" value={email} onChangeText={(value) => { setEmail(value); setError(''); }}
              placeholder="voce@email.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email"
              textContentType="emailAddress" autoFocus returnKeyType="send" onSubmitEditing={send} error={error} />
            <Button label="Enviar código" onPress={send} loading={busy} disabled={!validEmail} />
          </>
        ) : (
          <>
            <AuthHeader title="Digite o código" subtitle={`Enviamos para ${email.trim().toLowerCase()}. Confira também a caixa de spam.`} />
            <Pressable onPress={() => codeRef.current?.focus()} style={styles.codeRow} accessibilityLabel="Código de verificação">
              {Array.from({ length: CODE_LENGTH }).map((_, index) => {
                const filled = code[index];
                const active = index === code.length;
                return (
                  <View key={index} style={[styles.codeBox, { backgroundColor: colors.surface, borderColor: error ? colors.danger : active ? colors.primary : colors.border }]}>
                    <Text variant="title">{filled ?? ''}</Text>
                  </View>
                );
              })}
            </Pressable>
            <TextInput
              ref={codeRef}
              value={code}
              onChangeText={(value) => {
                const digits = value.replace(/\D/g, '').slice(0, CODE_LENGTH);
                setCode(digits);
                setError('');
                if (digits.length === CODE_LENGTH) verify(digits);
              }}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              maxLength={CODE_LENGTH}
              style={styles.hidden}
              accessibilityLabel="Código de 6 dígitos"
            />
            {error ? <Text variant="small" tone="danger" accessibilityLiveRegion="polite">{error}</Text> : null}
            <Button label="Confirmar" onPress={() => verify()} loading={busy} disabled={code.length !== CODE_LENGTH} />
            <View style={styles.resend}>
              <Button label={cooldown > 0 ? `Reenviar em ${cooldown}s` : 'Reenviar código'} variant="ghost" size="md" disabled={cooldown > 0 || busy} onPress={send} />
              <Button label="Trocar e-mail" variant="ghost" size="md" onPress={() => { setStep('email'); setCode(''); setError(''); }} />
            </View>
          </>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  codeRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  codeBox: { flex: 1, aspectRatio: 0.85, maxWidth: 58, borderWidth: 1.5, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
  resend: { flexDirection: 'row', justifyContent: 'space-between' },
});
