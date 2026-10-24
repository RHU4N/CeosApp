import { StyleSheet, Text, View } from 'react-native';
import { colors, shadow } from '../constants/theme';

export function CalculationExplanation({ explanation, theme }) {
  if (!explanation) return null;
  return <View accessibilityRole="summary" style={[styles.card, { borderColor: theme.color }]}>
    <Text style={[styles.title, { color: theme.dark }]}>{explanation.operation}</Text>
    <Text style={styles.label}>Fórmula</Text><Text style={styles.formula}>{explanation.formula}</Text>
    <Text style={styles.label}>Substituição</Text><Text style={styles.text}>{explanation.substitution}</Text>
    <Text style={styles.label}>Resolução</Text>{explanation.steps.map((item) => <View key={`${item.label}-${item.value}`}><Text style={styles.stepLabel}>{item.label}</Text><Text style={styles.text}>{item.value}</Text></View>)}
    {explanation.units ? <Text style={styles.note}>Unidade: {explanation.units}</Text> : null}
    {explanation.note ? <Text style={styles.note}>{explanation.note}</Text> : null}
    <Text style={styles.label}>Resultado confirmado pela API</Text><Text selectable style={[styles.final, { color: theme.dark }]}>{explanation.finalResult}</Text>
  </View>;
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, backgroundColor: colors.surface, borderRadius: 14, padding: 16, gap: 6, ...shadow },
  title: { fontSize: 17, fontWeight: '800' }, label: { color: colors.text, fontSize: 13, fontWeight: '800', marginTop: 6 },
  formula: { color: colors.text, fontSize: 16, fontWeight: '700' }, text: { color: colors.muted, lineHeight: 20 }, stepLabel: { color: colors.text, fontSize: 13, fontWeight: '700', marginTop: 2 }, note: { color: colors.muted, fontSize: 13, fontStyle: 'italic', lineHeight: 19 },
  final: { fontSize: 17, fontWeight: '800', lineHeight: 24 },
});
