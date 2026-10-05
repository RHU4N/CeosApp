import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../constants/theme';
import { PrimaryButton } from './PrimaryButton';

export function CalculationGuide({ guide, onUseExample, disabled }) {
  if (!guide) return null;

  return <View style={styles.card}>
    <Text style={styles.title}>Como a conta é feita</Text>
    <Text style={styles.label}>Fórmula</Text>
    <Text style={styles.formula}>{guide.formula}</Text>
    <Text style={styles.explanation}>{guide.explanation}</Text>
    <Text style={styles.label}>Exemplo</Text>
    <Text style={styles.example}>{guide.result}</Text>
    <PrimaryButton title="Usar este exemplo" variant="outline" onPress={onUseExample} disabled={disabled} />
  </View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.primarySoft, borderColor: colors.primaryLight, borderWidth: 1, borderRadius: 14, padding: 14, gap: 6 },
  title: { color: colors.primaryDark, fontSize: 16, fontWeight: '800' },
  label: { color: colors.text, fontSize: 13, fontWeight: '700', marginTop: 4 },
  formula: { color: colors.primaryDark, fontSize: 16, fontWeight: '800' },
  explanation: { color: colors.muted, lineHeight: 20 },
  example: { color: colors.text, fontWeight: '700', lineHeight: 20 },
});
