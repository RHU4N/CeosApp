import { StyleSheet, Text, View } from 'react-native';
import { colors, shadow } from '../constants/theme';
import { formatResult, localizeDecimals } from '../domain/formatResult';

export function parseNumericInput(raw) {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

export function MathApiResultCard({
  title = 'Resultado',
  result,
  theme = { color: colors.primary, soft: colors.primarySoft, dark: colors.primaryDark },
  badge,
  variables,
  children,
}) {
  if (!result) return null;

  const steps = Array.isArray(result.passos) ? result.passos : [];
  const variableEntries = variables
    ? Object.entries(variables).filter(([, v]) => v !== undefined && v !== null && v !== '')
    : result.variaveis && typeof result.variaveis === 'object'
      ? Object.entries(result.variaveis).filter(
          ([, v]) => v !== undefined && v !== null && typeof v !== 'object',
        )
      : [];

  return (
    <View style={styles.wrap}>
      <View style={styles.resultBox}>
        <View style={styles.resultHeader}>
          <Text style={styles.resultTitle}>{title}</Text>
          {badge ? (
            <View style={[styles.badge, { backgroundColor: badge.bg || theme.soft }]}>
              <Text style={[styles.badgeText, { color: badge.color || theme.dark }]}>
                {badge.label}
              </Text>
            </View>
          ) : null}
        </View>
        <Text selectable style={styles.resultValue}>
          {result.resultado == null || result.resultado === '' ? '' : formatResult(result.resultado)}
        </Text>
        {result.unidade ? (
          <Text style={styles.unit}>Unidade principal: {result.unidade}</Text>
        ) : null}
      </View>

      {children}

      <View accessibilityRole="summary" style={[styles.detailsBox, { borderColor: theme.color }]}>
        {result.formula ? (
          <>
            <Text style={styles.label}>Fórmula / Critério</Text>
            <Text selectable style={[styles.formula, { color: theme.dark }]}>
              {result.formula}
            </Text>
          </>
        ) : null}

        {variableEntries.length ? (
          <>
            <Text style={styles.label}>Valores informados</Text>
            <View style={styles.variablesList}>
              {variableEntries.map(([key, value]) => (
                <Text key={key} selectable style={styles.text}>
                  • {key}: {formatResult(value)}
                </Text>
              ))}
            </View>
          </>
        ) : null}

        {result.substituicao ? (
          <>
            <Text style={styles.label}>Substituição</Text>
            <Text selectable style={styles.text}>
              {localizeDecimals(result.substituicao)}
            </Text>
          </>
        ) : null}

        {steps.length ? (
          <>
            <Text style={styles.label}>Passo a passo</Text>
            {steps.map((step, index) => (
              <Text key={`${index}-${step}`} selectable style={styles.text}>
                {index + 1}. {localizeDecimals(step)}
              </Text>
            ))}
          </>
        ) : null}

        {result.interpretacao ? (
          <>
            <Text style={styles.label}>Interpretação</Text>
            <Text selectable style={styles.interpretation}>
              {localizeDecimals(result.interpretacao)}
            </Text>
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  resultBox: {
    backgroundColor: colors.successSoft,
    borderRadius: 14,
    padding: 16,
    gap: 6,
    ...shadow,
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  resultTitle: { color: colors.success, fontSize: 14, fontWeight: '800' },
  resultValue: { color: colors.text, fontSize: 20, fontWeight: '800', lineHeight: 28 },
  unit: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontSize: 12, fontWeight: '800' },
  detailsBox: {
    borderWidth: 1,
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 16,
    gap: 6,
    ...shadow,
  },
  label: { color: colors.text, fontSize: 13, fontWeight: '800', marginTop: 6 },
  formula: { fontSize: 15, fontWeight: '800' },
  variablesList: { gap: 2 },
  text: { color: colors.muted, lineHeight: 20 },
  interpretation: { color: colors.text, lineHeight: 21, fontWeight: '600' },
});
