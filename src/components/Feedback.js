import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors, shadow } from '../constants/theme';
import { CalculationExplanation } from './CalculationExplanation';

export function ErrorMessage({ message }) {
  if (!message) return null;
  return <View accessibilityRole="alert" style={styles.error}><Text style={styles.errorText}>{message}</Text></View>;
}

export function ResultCard({ title = 'Resultado', value }) {
  if (value === null || value === undefined) return null;
  const explanation = value?.__ceosExplanation;
  const resultValue = explanation ? value.value : value;
  const rendered = formatResult(resultValue);
  return <View style={styles.resultWrap}><View style={styles.result}><Text style={styles.resultTitle}>{title}</Text><Text selectable style={styles.resultValue}>{rendered}</Text></View><CalculationExplanation explanation={explanation} theme={value?.__ceosTheme || { color: colors.primary, dark: colors.primaryDark }} /></View>;
}

const resultLabels = {
  value: 'Resultado', resultado: 'Resultado', delta: 'Delta', raizes: 'Raízes',
  raiz1: 'Raiz 1', raiz2: 'Raiz 2', x1: 'x₁', x2: 'x₂', x: 'x', y: 'y',
  velocidadeX: 'Velocidade horizontal', velocidadeY: 'Velocidade vertical',
};

function formatResult(value) {
  if (Array.isArray(value)) return value.map(formatResult).join(', ');
  if (!value || typeof value !== 'object') return String(value);

  return Object.entries(value)
    .map(([key, item]) => `${resultLabels[key] || key}: ${formatResult(item)}`)
    .join('\n');
}

export function LoadingState({ label = 'Carregando...' }) {
  return <View style={styles.loading}><ActivityIndicator color={colors.primary} /><Text style={styles.loadingText}>{label}</Text></View>;
}

export function EmptyState({ title, detail }) {
  return <View style={styles.empty}><Text style={styles.emptyTitle}>{title}</Text>{detail ? <Text style={styles.emptyDetail}>{detail}</Text> : null}</View>;
}

const styles = StyleSheet.create({
  error: { backgroundColor: colors.dangerSoft, borderRadius: 10, padding: 12 },
  errorText: { color: colors.danger, lineHeight: 20 },
  resultWrap: { gap: 12 }, result: { backgroundColor: colors.successSoft, borderRadius: 14, padding: 16, gap: 6, ...shadow },
  resultTitle: { color: colors.success, fontSize: 14, fontWeight: '700' },
  resultValue: { color: colors.text, fontSize: 17, lineHeight: 24 },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12, padding: 24 },
  loadingText: { color: colors.muted },
  empty: { alignItems: 'center', padding: 32, gap: 8 },
  emptyTitle: { color: colors.text, fontSize: 17, fontWeight: '700', textAlign: 'center' },
  emptyDetail: { color: colors.muted, textAlign: 'center', lineHeight: 20 },
});
