import { StyleSheet, Text, View } from 'react-native';
import { colors, shadow } from '../constants/theme';

function printable(value) {
  if (Array.isArray(value)) return `[${value.join(', ')}]`;
  if (value && typeof value === 'object') return Object.entries(value).map(([key, item]) => `${key}: ${printable(item)}`).join(', ');
  return String(value);
}

export function buildCalculationExplanation({ guide, data, result }) {
  if (!guide || result === null || result === undefined) return null;
  const inputs = Object.entries(data).map(([key, value]) => `${key} = ${printable(value)}`);
  return {
    formula: guide.formula,
    inputs,
    substitution: inputs.join(', '),
    steps: [guide.explanation, 'A MathAPI aplicou a fórmula acima aos valores informados.'],
    finalResult: printable(result),
  };
}

export function CalculationExplanation({ explanation, theme }) {
  if (!explanation) return null;
  return <View accessibilityRole="summary" style={[styles.card, { borderColor: theme.color }]}>
    <Text style={[styles.title, { color: theme.dark }]}>Como chegamos ao resultado</Text>
    <Text style={styles.label}>Fórmula</Text><Text style={styles.formula}>{explanation.formula}</Text>
    <Text style={styles.label}>Valores informados</Text>{explanation.inputs.map((line) => <Text key={line} style={styles.text}>{line}</Text>)}
    <Text style={styles.label}>Substituição</Text><Text style={styles.text}>{explanation.substitution}</Text>
    <Text style={styles.label}>Passos</Text>{explanation.steps.map((line) => <Text key={line} style={styles.text}>• {line}</Text>)}
    <Text style={styles.label}>Resultado final</Text><Text selectable style={[styles.final, { color: theme.dark }]}>{explanation.finalResult}</Text>
  </View>;
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, backgroundColor: colors.surface, borderRadius: 14, padding: 16, gap: 6, ...shadow },
  title: { fontSize: 17, fontWeight: '800' }, label: { color: colors.text, fontSize: 13, fontWeight: '800', marginTop: 6 },
  formula: { color: colors.text, fontSize: 16, fontWeight: '700' }, text: { color: colors.muted, lineHeight: 20 },
  final: { fontSize: 17, fontWeight: '800', lineHeight: 24 },
});
