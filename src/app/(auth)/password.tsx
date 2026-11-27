import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View, type TextInputInstance } from 'react-native';
import { AuthHeader } from '@/components/AuthHeader';
import { Screen } from '@/components/Screen';
import { Button, Card, Icon, Input, Text } from '@/components/ui';
import { friendlyAuthError, sendPasswordReset, signInWithPassword, signUpWithPassword } from '@/lib/auth';
import { spacing, useAppTheme } from '@/theme';

type Mode = 'signin' | 'signup';

export default function PasswordAuth() {
  const { colors } = useAppTheme();
  const params = useLocalSearchParams<{ mode?: Mode }>();
  const [mode, setMode] = useState<Mode>(params.mode === 'signup' ? 'signup' : 'signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  const cleanEmail = email.trim().toLowerCase();
  const validEmail = /^\S+@\S+\.\S+$/.test(cleanEmail);
  const strongEnough = password.length >= 8;

  async function submit() {
    setError('');
    setNotice('');
    if (mode === 'signup' && name.trim().length < 2) return setError('Diga como quer ser chamado.');
    if (!validEmail) return setError('Digite um e-mail válido.');
    if (!strongEnough) return setError('A senha precisa ter pelo menos 8 caracteres.');
    setBusy(true);
    try {
      if (mode === 'signup') {
        const needsConfirmation = await signUpWithPassword(name.trim(), cleanEmail, password);
        if (needsConfirmation) setNotice(`Quase lá! Enviamos um link de confirmação para ${cleanEmail}. Depois é só entrar.`);
      } else {
        await signInWithPassword(cleanEmail, password);
      }
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function forgot() {
    setError('');
    if (!validEmail) return setError('Digite seu e-mail acima para receber o link de redefinição.');
    setBusy(true);
    try {
      await sendPasswordReset(cleanEmail);
      setNotice(`Se existir uma conta com ${cleanEmail}, você vai receber um link para criar uma nova senha.`);
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <AuthHeader
          title={mode === 'signup' ? 'Criar conta' : 'Entrar'}
          subtitle={mode === 'signup' ? 'Leva menos de um minuto.' : 'Que bom ver você de novo.'}
        />

        <View style={styles.form}>
          {mode === 'signup' && (
            <Input label="Nome" icon="user" value={name} onChangeText={setName} placeholder="Como quer ser chamado?"
              autoComplete="name" textContentType="name" returnKeyType="next" onSubmitEditing={() => emailRef.current?.focus()} />
          )}
          <Input ref={emailRef} label="E-mail" icon="mail" value={email} onChangeText={setEmail} placeholder="voce@email.com"
            keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress"
            returnKeyType="next" onSubmitEditing={() => passwordRef.current?.focus()} />
          <Input ref={passwordRef} label="Senha" icon="lock" value={password} onChangeText={setPassword} secure
            placeholder={mode === 'signup' ? 'Mínimo de 8 caracteres' : 'Sua senha'}
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            textContentType={mode === 'signup' ? 'newPassword' : 'password'} returnKeyType="go" onSubmitEditing={submit} />
          {mode === 'signup' && password.length > 0 && (
            <Text variant="small" style={{ color: strongEnough ? colors.success : colors.textMuted }}>
              {strongEnough ? '✓ Senha com tamanho seguro' : `Faltam ${8 - password.length} caracteres`}
            </Text>
          )}
        </View>

        {error ? <Text variant="small" tone="danger" accessibilityLiveRegion="polite">{error}</Text> : null}
        {notice ? (
          <Card style={[styles.notice, { backgroundColor: colors.successSoft, borderColor: colors.successSoft }]}>
            <Icon name="mail" size={18} color={colors.success} />
            <Text variant="small" style={{ color: colors.success, flex: 1 }}>{notice}</Text>
          </Card>
        ) : null}

        <Button label={mode === 'signup' ? 'Criar conta' : 'Entrar'} onPress={submit} loading={busy} />
        {mode === 'signin' && <Button label="Esqueci minha senha" variant="ghost" size="md" onPress={forgot} disabled={busy} />}
        <Button
          label={mode === 'signup' ? 'Já tenho conta' : 'Ainda não tenho conta'}
          variant="outline"
          size="md"
          onPress={() => { setMode(mode === 'signup' ? 'signin' : 'signup'); setError(''); setNotice(''); }}
        />
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  notice: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
});
