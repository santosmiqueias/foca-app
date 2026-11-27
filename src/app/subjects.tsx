import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { StackHeader } from '@/components/StackHeader';
import { Button, Icon, Input, Text } from '@/components/ui';
import { subjectColors, useData } from '@/providers/DataProvider';
import { radius, spacing, touchTarget, useAppTheme } from '@/theme';

/** Matérias com cor: usadas nos filtros, na criação rápida e no plano de revisão. */
export default function Subjects() {
  const { colors } = useAppTheme();
  const { subjects, tasks, addSubject, updateSubject, deleteSubject } = useData();
  const [name, setName] = useState('');

  async function add() {
    if (name.trim().length < 2) return;
    await addSubject(name);
    setName('');
  }

  function confirmDelete(id: string, label: string) {
    const run = () => deleteSubject(id);
    if (Platform.OS === 'web') { if (window.confirm(`Remover a matéria "${label}"? As tarefas continuam.`)) run(); return; }
    Alert.alert('Remover matéria?', `"${label}" sai da lista. As tarefas continuam.`, [{ text: 'Cancelar', style: 'cancel' }, { text: 'Remover', style: 'destructive', onPress: run }]);
  }

  return (
    <Screen>
      <StackHeader title="Matérias" subtitle="Toque na cor para trocar. O app reconhece essas matérias quando você digita." />
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Input value={name} onChangeText={setName} placeholder="Nova matéria" returnKeyType="done" onSubmitEditing={add} maxLength={60} accessibilityLabel="Nome da nova matéria" />
        </View>
        <Button label="Adicionar" size="md" onPress={add} disabled={name.trim().length < 2} />
      </View>
      {subjects.length === 0 && <Text tone="secondary">Nenhuma matéria ainda. Adicione as do seu semestre.</Text>}
      <View style={styles.list}>
        {[...subjects].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).map((subject) => {
          const count = tasks.filter((t) => !t.done && t.subject?.toLowerCase() === subject.name.toLowerCase()).length;
          const nextColor = subjectColors[(subjectColors.indexOf(subject.color) + 1) % subjectColors.length];
          return (
            <View key={subject.id} style={[styles.item, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Pressable onPress={() => updateSubject(subject.id, { color: nextColor })} accessibilityRole="button" accessibilityLabel={`Trocar cor de ${subject.name}`} style={styles.colorHit}>
                <View style={[styles.dot, { backgroundColor: subject.color }]} />
              </Pressable>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{subject.name}</Text>
                <Text variant="small" tone="muted" numeric>{count} {count === 1 ? 'pendente' : 'pendentes'}</Text>
              </View>
              <Pressable onPress={() => confirmDelete(subject.id, subject.name)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Remover ${subject.name}`} style={styles.colorHit}>
                <Icon name="trash" size={18} color={colors.textMuted} />
              </Pressable>
            </View>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  list: { gap: spacing.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, paddingRight: spacing.sm, borderRadius: radius.md, borderWidth: 1 },
  colorHit: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 20, height: 20, borderRadius: 10 },
});
