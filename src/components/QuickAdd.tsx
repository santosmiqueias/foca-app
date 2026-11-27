import { useMemo, useState } from 'react';
import { ActivityIndicator, Keyboard, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { kindLabels, parseQuickAdd, shortDateLabel } from '@/lib/dates';
import { useData } from '@/providers/DataProvider';
import { useUndo } from '@/providers/UndoProvider';
import { radius, spacing, useAppTheme } from '@/theme';
import { Icon, Text } from './ui';

/** Uma linha só: "prova de cálculo sexta" vira uma prova para sexta-feira. */
export function QuickAdd() {
  const { colors } = useAppTheme();
  const { addTask } = useData();
  const { show } = useUndo();
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const parsed = useMemo(() => (text.trim().length > 1 ? parseQuickAdd(text) : null), [text]);

  async function submit() {
    if (!parsed?.title || saving) return;
    setSaving(true);
    try {
      await addTask({ title: parsed.title, kind: parsed.kind, due_date: parsed.due_date, subject: null, remind: true, notes: null });
      setText('');
      Keyboard.dismiss();
      show(`${kindLabels[parsed.kind]} criada para ${shortDateLabel(parsed.due_date).toLowerCase()}.`);
    } catch {
      show('Não foi possível salvar. Verifique sua conexão.', { tone: 'error' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.wrap}>
      <View style={[styles.field, { backgroundColor: colors.surface, borderColor: parsed ? colors.primary : colors.border }]}>
        <Icon name="bolt" size={18} color={colors.primary} />
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder='Ex.: "prova de cálculo sexta"'
          placeholderTextColor={colors.textMuted}
          style={[styles.input, { color: colors.text }]}
          returnKeyType="done"
          onSubmitEditing={submit}
          accessibilityLabel="Criar tarefa rápida"
          accessibilityHint="Escreva o que precisa fazer e quando, por exemplo prova de cálculo sexta"
        />
        <Pressable
          onPress={submit}
          disabled={!parsed?.title || saving}
          accessibilityRole="button"
          accessibilityLabel="Adicionar"
          style={[styles.send, { backgroundColor: parsed?.title ? colors.primary : colors.surfaceAlt }]}>
          {saving ? <ActivityIndicator color="#fff" size="small" /> : <Icon name="add" size={18} color={parsed?.title ? '#fff' : colors.textMuted} />}
        </Pressable>
      </View>
      {parsed?.title ? (
        <Text variant="small" tone="secondary" style={styles.preview}>
          {kindLabels[parsed.kind]} • {shortDateLabel(parsed.due_date)} • lembrete ativado
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  field: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 1.5, borderRadius: radius.lg, paddingLeft: spacing.lg, paddingRight: 6, minHeight: 56 },
  input: { flex: 1, fontSize: 16, paddingVertical: spacing.md, ...(Platform.OS === 'web' ? { outlineStyle: 'none' as never } : null) },
  send: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  preview: { marginLeft: spacing.lg },
});
