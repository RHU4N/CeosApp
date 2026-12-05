import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../constants/theme';
import { localizeDecimals } from '../domain/formatResult';
import { PrimaryButton } from './PrimaryButton';

export function CalculationGuide({ guide, onUseExample, disabled, theme = { color: colors.primary, soft: colors.primarySoft, dark: colors.primaryDark } }) {
  const [expanded, setExpanded] = useState(false);
  if (!guide) return null;

  return <View style={[styles.card, { backgroundColor: theme.soft, borderColor: theme.color }]}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded }} accessibilityLabel="Ver fórmula e exemplo" onPress={() => setExpanded((current) => !current)} style={styles.trigger}>
      <Text style={[styles.title, { color: theme.dark }]}>Ver fórmula e exemplo</Text>
      <Text style={[styles.chevron, { color: theme.color }]}>{expanded ? '⌃' : '⌄'}</Text>
    </Pressable>
    {!expanded ? null : <>
      <Text style={styles.label}>Fórmula</Text>
      <Text style={[styles.formula, { color: theme.dark }]}>{guide.formula}</Text>
      <Text style={styles.explanation}>{guide.explanation}</Text>
      <Text style={styles.label}>Exemplo</Text>
      <Text style={styles.example}>{localizeDecimals(guide.result)}</Text>
      <PrimaryButton title="Usar este exemplo" variant="outline" color={theme.color} onPress={() => { onUseExample(); setExpanded(false); }} disabled={disabled} />
    </>}
  </View>;
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 6 },
  trigger: { minHeight: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 16, fontWeight: '800' }, chevron: { fontSize: 20, fontWeight: '800' },
  label: { color: colors.text, fontSize: 13, fontWeight: '700', marginTop: 4 },
  formula: { fontSize: 16, fontWeight: '800' }, explanation: { color: colors.muted, lineHeight: 20 },
  example: { color: colors.text, fontWeight: '700', lineHeight: 20 },
});
