import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChoiceChips } from '../../components/ChoiceChips';
import { ErrorMessage, ResultCard } from '../../components/Feedback';
import { FormInput } from '../../components/FormInput';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { colors, shadow } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { mathService } from '../../services/mathService';
import { userDataService } from '../../services/userDataService';

const configurations = {
  funcao: { title: 'Funções', typeLabel: 'Tipo de função', options: [{ value: 'funcao1', label: 'Linear' }, { value: 'funcao2', label: 'Quadrática' }], fields: { funcao1: [{ key: 'a', label: 'Coeficiente a' }, { key: 'b', label: 'Coeficiente b' }, { key: 'x', label: 'Valor de x (opcional)', optional: true }], funcao2: [{ key: 'a', label: 'Coeficiente a' }, { key: 'b', label: 'Coeficiente b' }, { key: 'c', label: 'Coeficiente c' }, { key: 'x', label: 'Valor de x (opcional)', optional: true }] } },
  analise: { title: 'Análise combinatória', typeLabel: 'Operação', options: [{ value: 'permutacao', label: 'Permutação' }, { value: 'combinacao', label: 'Combinação' }, { value: 'arranjo', label: 'Arranjo' }, { value: 'arranjoRep', label: 'Com repetição' }], fields: { permutacao: [{ key: 'n', label: 'Número de elementos (n)' }], combinacao: [{ key: 'n', label: 'Número de elementos (n)' }, { key: 'k', label: 'Número de escolhas (k)' }], arranjo: [{ key: 'n', label: 'Número de elementos (n)' }, { key: 'k', label: 'Número de escolhas (k)' }], arranjoRep: [{ key: 'n', label: 'Número de elementos (n)' }, { key: 'k', label: 'Número de escolhas (k)' }] } },
  financeiro: { title: 'Matemática financeira', typeLabel: 'Operação', options: [{ value: 'variacao', label: 'Variação' }, { value: 'variacao-percentual', label: 'Variação percentual' }, { value: 'juros-simples', label: 'Juros simples' }, { value: 'juros-compostos', label: 'Juros compostos' }], fields: { variacao: [{ key: 'p', label: 'Percentual' }, { key: 'v', label: 'Valor de referência' }], 'variacao-percentual': [{ key: 'vi', label: 'Valor inicial' }, { key: 'vf', label: 'Valor final' }], 'juros-simples': [{ key: 'c', label: 'Capital' }, { key: 'i', label: 'Taxa de juros (%)' }, { key: 'n', label: 'Períodos' }], 'juros-compostos': [{ key: 'c', label: 'Capital' }, { key: 'i', label: 'Taxa de juros (%)' }, { key: 't', label: 'Períodos' }] } },
};

export default function CalculatorDetailScreen() {
  const { kind } = useLocalSearchParams(); const router = useRouter(); const { user } = useAuth();
  const config = configurations[kind] || configurations.funcao;
  const [type, setType] = useState(config.options[0].value); const [values, setValues] = useState({}); const [result, setResult] = useState(null); const [error, setError] = useState(''); const [loading, setLoading] = useState(false);
  const fields = useMemo(() => config.fields[type], [config, type]);
  function changeType(nextType) { setType(nextType); setValues({}); setResult(null); setError(''); }
  function clear() { setValues({}); setResult(null); setError(''); }
  async function submit() {
    setError(''); setResult(null);
    const data = {};
    for (const field of fields) { const raw = values[field.key]?.trim() || ''; if (!raw && field.optional) continue; if (!raw || Number.isNaN(Number(raw))) { setError(`Informe um valor numérico para ${field.label.toLowerCase()}.`); return; } data[field.key] = Number(raw); }
    if (kind === 'financeiro' && ['juros-simples', 'juros-compostos'].includes(type) && data.i >= 1) data.i /= 100;
    setLoading(true);
    try {
      const response = kind === 'funcao' ? await mathService.calculateFunction(type, data) : kind === 'analise' ? await mathService.calculateAnalysis(type, data) : await mathService.calculateFinancial(type, data);
      setResult(response);
      if (user) {
        userDataService.saveHistory({ tipo: `${config.title}:${type}`, valores: Object.entries(data).map(([key, value]) => `${key}=${value}`).join(', '), resultado: typeof response === 'object' ? JSON.stringify(response) : String(response) }).catch(() => {});
      }
    } catch (nextError) { setError(nextError.message || 'Não foi possível calcular agora.'); }
    finally { setLoading(false); }
  }
  return <Screen edges={['top', 'left', 'right']}><KeyboardAvoidingView style={styles.flex} behavior={Platform.select({ ios: 'padding', default: undefined })}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><PrimaryButton title="‹ Voltar" variant="outline" onPress={() => router.back()} style={styles.back} /><Text style={styles.title}>{config.title}</Text><Text style={styles.subtitle}>Preencha os valores para calcular. Seus resultados são salvos no histórico quando você está conectado.</Text><View style={styles.card}><ChoiceChips label={config.typeLabel} value={type} options={config.options} onChange={changeType} disabled={loading} /><View style={styles.fields}>{fields.map((field) => <FormInput key={field.key} label={field.label} placeholder={field.optional ? 'Opcional' : 'Digite um número'} value={values[field.key] || ''} onChangeText={(value) => setValues((current) => ({ ...current, [field.key]: value }))} keyboardType="decimal-pad" inputMode="decimal" editable={!loading} returnKeyType="next" />)}</View><ErrorMessage message={error} /><PrimaryButton title="Calcular" onPress={submit} loading={loading} /><PrimaryButton title="Limpar campos" variant="outline" onPress={clear} disabled={loading} /></View><ResultCard value={result} /></ScrollView></KeyboardAvoidingView></Screen>;
}
const styles = StyleSheet.create({ flex: { flex: 1 }, content: { padding: 20, gap: 15 }, back: { alignSelf: 'flex-start', minHeight: 40 }, title: { color: colors.text, fontSize: 25, fontWeight: '800' }, subtitle: { color: colors.muted, lineHeight: 21 }, card: { backgroundColor: colors.surface, padding: 16, borderRadius: 16, gap: 16, ...shadow }, fields: { gap: 12 } });
