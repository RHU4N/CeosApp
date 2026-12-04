import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { CalculationGuide } from '../../components/CalculationGuide';
import { CeosFooter } from '../../components/CeosFooter';
import { CeosHeader } from '../../components/CeosHeader';
import { ChoiceChips } from '../../components/ChoiceChips';
import { FavoriteToggle } from '../../components/FavoriteToggle';
import { ErrorMessage } from '../../components/Feedback';
import { CalculationExplanation } from '../../components/CalculationExplanation';
import { FormInput } from '../../components/FormInput';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { getCalculatorByKey } from '../../constants/calculatorCatalog';
import { colors, getAreaTheme, shadow } from '../../constants/theme';
import { buildMatrixExplanation } from '../../domain/explanations';
import { useAuth } from '../../contexts/AuthContext';
import { useTTS } from '../../hooks/useTTS';
import { mathService } from '../../services/mathService';
import { userDataService } from '../../services/userDataService';

const operations = [
  { value: 'soma', label: 'Adição' },
  { value: 'subtracao', label: 'Subtração' },
  { value: 'multiplicacao', label: 'Multiplicação' },
];

const guides = {
  soma: { formula: 'Cᵢⱼ = Aᵢⱼ + Bᵢⱼ', explanation: 'As duas matrizes precisam ter a mesma dimensão; some as posições correspondentes.', values: {}, result: 'A = [[1, 2], [3, 4]] e B = [[5, 6], [7, 8]] → C = [[6, 8], [10, 12]]' },
  subtracao: { formula: 'Cᵢⱼ = Aᵢⱼ − Bᵢⱼ', explanation: 'As duas matrizes precisam ter a mesma dimensão; subtraia as posições correspondentes.', values: {}, result: 'A = [[9, 5], [1, 3]] e B = [[2, 1], [4, 2]] → C = [[7, 4], [-3, 1]]' },
  multiplicacao: { formula: 'Cᵢⱼ = Σ AᵢₖBₖⱼ', explanation: 'O número de colunas de A deve ser igual ao número de linhas de B.', values: {}, result: 'A = [[1, 2], [3, 4]] e B = [[5, 6], [7, 8]] → C = [[19, 22], [43, 50]]' },
};

const exampleMatrices = {
  soma: { a: [[1, 2], [3, 4]], b: [[5, 6], [7, 8]] },
  subtracao: { a: [[9, 5], [1, 3]], b: [[2, 1], [4, 2]] },
  multiplicacao: { a: [[1, 2], [3, 4]], b: [[5, 6], [7, 8]] },
};

function buildMatrix(rows, columns) {
  return Array.from({ length: rows }, () => Array(columns).fill(''));
}

function resizeMatrix(matrix, rows, columns) {
  return Array.from({ length: rows }, (_, row) => Array.from(
    { length: columns },
    (_, column) => matrix[row]?.[column] ?? '',
  ));
}

function toDimension(value) {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) ? Math.max(1, Math.min(8, number)) : 1;
}

function isNumericMatrix(matrix) {
  return matrix.every((row) => row.every((value) => value !== '' && Number.isFinite(Number(value))));
}

function numberMatrix(matrix) {
  return matrix.map((row) => row.map(Number));
}

function MatrixGrid({ title, matrix, onChange, editable = true }) {
  return <View style={styles.matrixSection}>
    <Text style={styles.matrixTitle}>{title}</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.matrixScroll}>
      <View style={styles.matrix}>
        {matrix.map((row, rowIndex) => <View key={`${title}-${rowIndex}`} style={styles.matrixRow}>
          {row.map((value, columnIndex) => editable
            ? <TextInput key={`${title}-${rowIndex}-${columnIndex}`} accessibilityLabel={`${title}, linha ${rowIndex + 1}, coluna ${columnIndex + 1}`} value={String(value)} onChangeText={(next) => onChange(rowIndex, columnIndex, next)} keyboardType="decimal-pad" style={styles.matrixInput} />
            : <View key={`${title}-${rowIndex}-${columnIndex}`} style={styles.matrixValue}><Text style={styles.matrixValueText}>{String(value)}</Text></View>)}
        </View>)}
      </View>
    </ScrollView>
  </View>;
}

export default function MatrixCalculatorScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { speak } = useTTS();
  const theme = getAreaTheme('matematica');
  const matrixCalculator = getCalculatorByKey('matrizes');
  const [operation, setOperation] = useState('soma');
  const [rowsA, setRowsA] = useState(2); const [columnsA, setColumnsA] = useState(2);
  const [rowsB, setRowsB] = useState(2); const [columnsB, setColumnsB] = useState(2);
  const [matrixA, setMatrixA] = useState(() => buildMatrix(2, 2));
  const [matrixB, setMatrixB] = useState(() => buildMatrix(2, 2));
  const [result, setResult] = useState(null); const [explanation, setExplanation] = useState(null); const [error, setError] = useState(''); const [loading, setLoading] = useState(false);

  const compatibility = useMemo(() => operation === 'multiplicacao'
    ? 'Para multiplicar, as colunas de A devem ser iguais às linhas de B.'
    : 'Para somar ou subtrair, as duas matrizes devem ter a mesma dimensão.', [operation]);

  function setCell(setMatrix, row, column, value) {
    setMatrix((current) => current.map((line, lineIndex) => line.map((cell, cellIndex) => (
      lineIndex === row && cellIndex === column ? value : cell
    ))));
    setError(''); setResult(null); setExplanation(null);
  }

  function updateRowsA(value) { const next = toDimension(value); setRowsA(next); setMatrixA((current) => resizeMatrix(current, next, columnsA)); }
  function updateColumnsA(value) { const next = toDimension(value); setColumnsA(next); setMatrixA((current) => resizeMatrix(current, rowsA, next)); }
  function updateRowsB(value) { const next = toDimension(value); setRowsB(next); setMatrixB((current) => resizeMatrix(current, next, columnsB)); }
  function updateColumnsB(value) { const next = toDimension(value); setColumnsB(next); setMatrixB((current) => resizeMatrix(current, rowsB, next)); }

  function useExample() {
    const example = exampleMatrices[operation];
    setRowsA(example.a.length); setColumnsA(example.a[0].length);
    setRowsB(example.b.length); setColumnsB(example.b[0].length);
    setMatrixA(example.a.map((row) => row.map(String)));
    setMatrixB(example.b.map((row) => row.map(String)));
    setResult(null); setExplanation(null); setError('');
  }

  async function submit() {
    setError(''); setResult(null); setExplanation(null);
    if (!isNumericMatrix(matrixA) || !isNumericMatrix(matrixB)) {
      setError('Preencha todas as células das matrizes com números válidos.');
      return;
    }
    if (operation !== 'multiplicacao' && (rowsA !== rowsB || columnsA !== columnsB)) {
      setError('Para esta operação, as matrizes precisam ter a mesma dimensão.');
      return;
    }
    if (operation === 'multiplicacao' && columnsA !== rowsB) {
      setError('Para multiplicar, as colunas de A precisam ser iguais às linhas de B.');
      return;
    }

    const a = numberMatrix(matrixA); const b = numberMatrix(matrixB);
    setLoading(true);
    try {
      const response = await mathService.calculateMatrix(operation, a, b);
      const matrix = response?.matriz;
      if (!Array.isArray(matrix)) throw new Error('A API não retornou uma matriz válida.');
      setResult(matrix);
      setExplanation(buildMatrixExplanation({ operation, a, b, result: matrix }));
      speak('Matriz calculada com sucesso.');
      if (user) {
        try {
          await userDataService.saveHistory({ tipo: `Matrizes: ${operation}`, valores: `A=${JSON.stringify(a)}, B=${JSON.stringify(b)}`, resultado: JSON.stringify(matrix) });
        } catch (historyError) {
          setError(historyError.message || 'A matriz foi calculada, mas não foi possível salvá-la no histórico.');
        }
      }
    } catch (nextError) {
      setError(nextError.message || 'Não foi possível calcular a matriz agora.');
      speak('Não foi possível calcular a matriz.');
    } finally {
      setLoading(false);
    }
  }

  function clear() {
    setMatrixA(buildMatrix(rowsA, columnsA)); setMatrixB(buildMatrix(rowsB, columnsB)); setResult(null); setExplanation(null); setError('');
  }

  return <Screen><CeosHeader back /><KeyboardAvoidingView style={styles.flex} behavior={Platform.select({ ios: 'padding', default: undefined })}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <View style={styles.breadcrumb}><Text onPress={() => router.replace('/(app)')} style={styles.link}>Céos</Text><Text style={styles.separator}>›</Text><Text onPress={() => router.replace('/(app)/calculators?area=matematica')} style={styles.link}>Matemática</Text><Text style={styles.separator}>›</Text><Text style={styles.current}>Matrizes</Text></View>
    <Text style={styles.title}>Matrizes</Text><Text style={styles.subtitle}>Adicione, subtraia ou multiplique matrizes como no CEOS Web.</Text>
    <FavoriteToggle resourceId={matrixCalculator?.resourceId || 'calc:matematica:matrizes'} resourceType="calculation" nome={matrixCalculator?.title || 'Matrizes'} descricao={matrixCalculator?.detail} metadata={{ route: '/calculator/matrizes', area: 'matematica' }} theme={theme} />
    <View style={styles.card}><ChoiceChips label="Operação" value={operation} options={operations} onChange={(next) => { setOperation(next); setError(''); setResult(null); setExplanation(null); }} disabled={loading} color={theme.color} />
      <Text style={styles.notice}>{compatibility}</Text>
      <View style={styles.dimensions}><FormInput label="Linhas A" value={String(rowsA)} onChangeText={updateRowsA} keyboardType="number-pad" editable={!loading} /><FormInput label="Colunas A" value={String(columnsA)} onChangeText={updateColumnsA} keyboardType="number-pad" editable={!loading} /><FormInput label="Linhas B" value={String(rowsB)} onChangeText={updateRowsB} keyboardType="number-pad" editable={!loading} /><FormInput label="Colunas B" value={String(columnsB)} onChangeText={updateColumnsB} keyboardType="number-pad" editable={!loading} /></View>
      <MatrixGrid title="Matriz A" matrix={matrixA} onChange={(row, column, value) => setCell(setMatrixA, row, column, value)} />
      <MatrixGrid title="Matriz B" matrix={matrixB} onChange={(row, column, value) => setCell(setMatrixB, row, column, value)} />
      <CalculationGuide guide={guides[operation]} onUseExample={useExample} disabled={loading} />
      <ErrorMessage message={error} /><PrimaryButton title="Calcular" onPress={submit} loading={loading} color={theme.color} darkColor={theme.dark} /><PrimaryButton title="Limpar campos" variant="outline" onPress={clear} disabled={loading} color={theme.color} />
    </View>
    {result ? <View style={styles.result}><Text style={styles.resultTitle}>Resultado</Text><MatrixGrid title="Matriz resultante" matrix={result} editable={false} /></View> : null}
    <CalculationExplanation explanation={explanation} theme={theme} />
    <CeosFooter />
  </ScrollView></KeyboardAvoidingView></Screen>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 }, content: { flexGrow: 1, padding: 20, paddingBottom: 0, gap: 15 },
  breadcrumb: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 7 }, link: { color: colors.math, fontSize: 13, fontWeight: '700' }, separator: { color: colors.muted }, current: { color: colors.muted, fontSize: 13 },
  title: { color: colors.math, fontSize: 28, fontWeight: '800', textAlign: 'center' }, subtitle: { color: colors.muted, textAlign: 'center', lineHeight: 21 },
  card: { backgroundColor: colors.surface, borderTopColor: colors.math, borderTopWidth: 4, borderRadius: 16, padding: 18, gap: 16, ...shadow }, notice: { color: colors.muted, lineHeight: 20 },
  dimensions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, matrixSection: { gap: 8 }, matrixTitle: { color: colors.text, fontWeight: '800' }, matrixScroll: { paddingRight: 4 }, matrix: { gap: 6, padding: 10, backgroundColor: colors.surfaceMuted, borderRadius: 10 }, matrixRow: { flexDirection: 'row', gap: 6 }, matrixInput: { width: 54, minHeight: 48, color: colors.text, textAlign: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: 8, backgroundColor: colors.surface }, matrixValue: { width: 54, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: 8, backgroundColor: colors.surface }, matrixValueText: { color: colors.text, fontWeight: '700' },
  result: { backgroundColor: colors.successSoft, borderRadius: 14, padding: 16, gap: 10, ...shadow }, resultTitle: { color: colors.success, fontSize: 16, fontWeight: '800' },
});
