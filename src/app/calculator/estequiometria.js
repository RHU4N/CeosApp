import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { CalculationGuide } from '../../components/CalculationGuide';
import { CalculationTypeSelector } from '../../components/CalculationTypeSelector';
import { CeosFooter } from '../../components/CeosFooter';
import { CeosHeader } from '../../components/CeosHeader';
import { ChoiceChips } from '../../components/ChoiceChips';
import { FavoriteToggle } from '../../components/FavoriteToggle';
import { ErrorMessage } from '../../components/Feedback';
import { FormInput } from '../../components/FormInput';
import {
  MathApiResultCard,
  parseNumericInput,
} from '../../components/MathApiResultCard';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { getCalculatorByKey } from '../../constants/calculatorCatalog';
import { colors, getAreaTheme, shadow } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { useTTS } from '../../hooks/useTTS';
import { mathService } from '../../services/mathService';
import { userDataService } from '../../services/userDataService';
import { formatResult } from '../../domain/formatResult';

const OPERATIONS = [
  { value: 'balanceamento', label: 'Balanceamento' },
  { value: 'massa-molar', label: 'Massa molar' },
  { value: 'conversao', label: 'Conversão g ↔ mol' },
  { value: 'proporcao-molar', label: 'Proporção molar' },
  { value: 'massa-teorica', label: 'Massa teórica' },
  { value: 'reagente-limitante', label: 'Reagente limitante' },
];

const QUICK_EQUATIONS = [
  'H2 + O2 -> H2O',
  'CaCO3 -> CaO + CO2',
  'Fe + O2 -> Fe2O3',
  'CH4 + O2 -> CO2 + H2O',
];

const GUIDES = {
  balanceamento: {
    formula: 'Σ(coef × átomos_reagentes) = Σ(coef × átomos_produtos)',
    explanation: 'Informe reagentes e produtos separados por ->, =>, → ou =.',
    result: 'H2 + O2 -> H2O  ⇒  2 H2 + O2 -> 2 H2O',
  },
  'massa-molar': {
    formula: 'M = Σ(quantidade_i × massa_atômica_i)',
    explanation: 'Informe uma fórmula química válida com maiúsculas/minúsculas (ex.: CaCO3, H2SO4).',
    result: 'CaCO3  ⇒  100.086 g/mol',
  },
  conversao: {
    formula: 'n = m / M  ou  m = n × M',
    explanation: 'Converta massa (g) em mols ou mols em massa usando fórmula química ou massa molar.',
    result: '36.03 g de H2O (18.015 g/mol)  ⇒  2 mol',
  },
  'proporcao-molar': {
    formula: 'n_destino = n_origem × (coef_destino / coef_origem)',
    explanation: 'Balanceia a equação e calcula mols e massas equivalentes entre duas espécies.',
    result: 'H2 + O2 -> H2O; 1.5 mol O2 -> H2O  ⇒  3 mol de H2O',
  },
  'massa-teorica': {
    formula: 'm_produto = (n_reagente × (coef_prod / coef_reag)) × M_produto',
    explanation: 'Calcula o rendimento teórico máximo de um produto a partir de um reagente.',
    result: 'H2 + O2 -> H2O; 4.032 g H2 -> H2O  ⇒  36.03 g',
  },
  'reagente-limitante': {
    formula: 'ξ = min(n_reagente_i / coef_i)',
    explanation: 'Identifica o reagente limitante, reagentes em excesso e massa teórica dos produtos.',
    result: 'H2 + O2 -> H2O; H2=4 g, O2=32 g  ⇒  limitante H2',
  },
};

function extractReactantsFromEquation(equacao) {
  const parts = String(equacao || '').split(/->|=>|→|=/);
  if (!parts[0]) return [];
  return parts[0]
    .split('+')
    .map((term) => term.trim().replace(/^\d+\s*/, '').trim())
    .filter(Boolean);
}

function createReactantRow(formula = '', mode = 'massa', amount = '') {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    formula,
    mode,
    amount,
  };
}

export default function EstequiometriaScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { speak } = useTTS();
  const theme = getAreaTheme('quimica');
  const catalogItem = getCalculatorByKey('estequiometria');

  const [type, setType] = useState('balanceamento');
  const [equacao, setEquacao] = useState('H2 + O2 -> H2O');
  const [formula, setFormula] = useState('');
  const [direcao, setDirecao] = useState('gramas-para-mols');
  const [quantidadeConv, setQuantidadeConv] = useState('');
  const [massaMolarInput, setMassaMolarInput] = useState('');
  const [especieOrigem, setEspecieOrigem] = useState('');
  const [especieDestino, setEspecieDestino] = useState('');
  const [quantidadeMols, setQuantidadeMols] = useState('');
  const [reagente, setReagente] = useState('');
  const [produto, setProduto] = useState('');
  const [theoreticalMode, setTheoreticalMode] = useState('massa');
  const [theoreticalAmount, setTheoreticalAmount] = useState('');
  const [reactants, setReactants] = useState([
    createReactantRow('H2', 'massa', ''),
    createReactantRow('O2', 'massa', ''),
  ]);
  const [produtoAlvo, setProdutoAlvo] = useState('');

  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function resetOutputs() {
    setError('');
    setResult(null);
  }

  function handleSelectType(nextType) {
    setType(nextType);
    resetOutputs();
  }

  function useExample() {
    resetOutputs();
    if (type === 'balanceamento') {
      setEquacao('CaCO3 -> CaO + CO2');
      return;
    }
    if (type === 'massa-molar') {
      setFormula('CaCO3');
      return;
    }
    if (type === 'conversao') {
      setDirecao('gramas-para-mols');
      setQuantidadeConv('36,03');
      setFormula('H2O');
      setMassaMolarInput('');
      return;
    }
    if (type === 'proporcao-molar') {
      setEquacao('H2 + O2 -> H2O');
      setEspecieOrigem('O2');
      setEspecieDestino('H2O');
      setQuantidadeMols('1,5');
      return;
    }
    if (type === 'massa-teorica') {
      setEquacao('H2 + O2 -> H2O');
      setReagente('H2');
      setProduto('H2O');
      setTheoreticalMode('massa');
      setTheoreticalAmount('4,032');
      return;
    }
    setEquacao('H2 + O2 -> H2O');
    setReactants([
      createReactantRow('H2', 'massa', '4'),
      createReactantRow('O2', 'massa', '32'),
    ]);
    setProdutoAlvo('H2O');
  }

  function fillReactantsFromEquation() {
    const extracted = extractReactantsFromEquation(equacao);
    if (!extracted.length) {
      setError('Não foi possível identificar reagentes na equação informada.');
      return;
    }
    setReactants(extracted.map((item) => createReactantRow(item, 'massa', '')));
    resetOutputs();
  }

  function updateReactant(id, patch) {
    setReactants((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    );
    resetOutputs();
  }

  function clearFields() {
    setEquacao('');
    setFormula('');
    setQuantidadeConv('');
    setMassaMolarInput('');
    setEspecieOrigem('');
    setEspecieDestino('');
    setQuantidadeMols('');
    setReagente('');
    setProduto('');
    setTheoreticalAmount('');
    setReactants([createReactantRow('', 'massa', '')]);
    setProdutoAlvo('');
    resetOutputs();
  }

  function buildPayload() {
    if (type === 'balanceamento') {
      const cleanEq = equacao.trim();
      if (!cleanEq) throw new Error('Informe a equação química.');
      return { equacao: cleanEq };
    }

    if (type === 'massa-molar') {
      const cleanFormula = formula.trim();
      if (!cleanFormula) throw new Error('Informe a fórmula química.');
      return { formula: cleanFormula };
    }

    if (type === 'conversao') {
      const qty = parseNumericInput(quantidadeConv);
      if (qty === null || qty < 0) {
        throw new Error(
          direcao === 'gramas-para-mols'
            ? 'Informe uma massa não negativa válida (g).'
            : 'Informe uma quantidade não negativa válida (mol).',
        );
      }
      const cleanFormula = formula.trim();
      const parsedMm = massaMolarInput.trim()
        ? parseNumericInput(massaMolarInput)
        : null;
      if (massaMolarInput.trim() && (parsedMm === null || parsedMm <= 0)) {
        throw new Error('A massa molar deve ser um número positivo.');
      }
      if (!cleanFormula && parsedMm === null) {
        throw new Error('Informe a fórmula química ou a massa molar.');
      }
      return {
        direcao,
        ...(direcao === 'gramas-para-mols' ? { massa: qty } : { mols: qty }),
        ...(cleanFormula ? { formula: cleanFormula } : {}),
        ...(parsedMm !== null ? { massaMolar: parsedMm } : {}),
      };
    }

    if (type === 'proporcao-molar') {
      const cleanEq = equacao.trim();
      const orig = especieOrigem.trim();
      const dest = especieDestino.trim();
      const mols = parseNumericInput(quantidadeMols);
      if (!cleanEq) throw new Error('Informe a equação química.');
      if (!orig) throw new Error('Informe a espécie de origem.');
      if (!dest) throw new Error('Informe a espécie de destino.');
      if (mols === null || mols < 0) {
        throw new Error('Informe uma quantidade de mols não negativa.');
      }
      return {
        equacao: cleanEq,
        especieOrigem: orig,
        especieDestino: dest,
        quantidadeMols: mols,
      };
    }

    if (type === 'massa-teorica') {
      const cleanEq = equacao.trim();
      const cleanReag = reagente.trim();
      const cleanProd = produto.trim();
      const qty = parseNumericInput(theoreticalAmount);
      if (!cleanEq) throw new Error('Informe a equação química.');
      if (!cleanReag) throw new Error('Informe a fórmula do reagente.');
      if (!cleanProd) throw new Error('Informe a fórmula do produto.');
      if (qty === null || qty < 0) {
        throw new Error('Informe uma quantidade não negativa para o reagente.');
      }
      return {
        equacao: cleanEq,
        reagente: cleanReag,
        produto: cleanProd,
        ...(theoreticalMode === 'massa'
          ? { massaReagente: qty }
          : { molsReagente: qty }),
      };
    }

    const cleanEq = equacao.trim();
    if (!cleanEq) throw new Error('Informe a equação química.');
    /* istanbul ignore if -- sempre há ao menos uma linha: a remoção só aparece com duas ou mais */
    if (!reactants.length) {
      throw new Error('Adicione ao menos um reagente.');
    }
    const parsedReactants = reactants.map((row, index) => {
      const cleanFormula = row.formula.trim();
      if (!cleanFormula) {
        throw new Error(`Informe a fórmula do reagente ${index + 1}.`);
      }
      const val = parseNumericInput(row.amount);
      if (val === null || val < 0) {
        throw new Error(
          `Informe um valor não negativo para ${cleanFormula}.`,
        );
      }
      return {
        formula: cleanFormula,
        ...(row.mode === 'massa' ? { massa: val } : { mols: val }),
      };
    });

    const cleanTarget = produtoAlvo.trim();
    return {
      equacao: cleanEq,
      reagentes: parsedReactants,
      ...(cleanTarget ? { produtoAlvo: cleanTarget } : {}),
    };
  }

  async function submit() {
    resetOutputs();
    let payload;
    try {
      payload = buildPayload();
    } catch (validationError) {
      setError(validationError.message);
      return;
    }

    setLoading(true);
    try {
      const response = await mathService.calculateStoichiometry(type, payload);
      setResult(response);
      speak('Cálculo estequiométrico concluído.');

      if (user) {
        try {
          const summaryValues = Object.entries(payload)
            .map(([key, value]) =>
              `${key}=${formatResult(value)}`,
            )
            .join(', ');
          await userDataService.saveHistory({
            tipo: `Quimica:Estequiometria:${type}`,
            valores: summaryValues,
            resultado: formatResult(response?.resultado ?? response),
          });
        } catch (historyError) {
          setError(
            historyError.message ||
              'Calculado com sucesso, mas não foi possível salvar no histórico.',
          );
        }
      }
    } catch (nextError) {
      setError(nextError.message || 'Não foi possível calcular agora.');
      speak('Não foi possível calcular.');
    } finally {
      setLoading(false);
    }
  }

  const conservationEntries =
    result?.conservacao && typeof result.conservacao === 'object'
      ? Object.entries(result.conservacao)
      : [];

  return (
    <Screen>
      <CeosHeader back />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.select({ ios: 'padding', default: undefined })}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.breadcrumb}>
            <Text onPress={() => router.replace('/(app)')} style={styles.link}>
              Céos
            </Text>
            <Text style={styles.separator}>›</Text>
            <Text
              onPress={() => router.replace('/(app)/calculators?area=quimica')}
              style={styles.link}
            >
              Química
            </Text>
            <Text style={styles.separator}>›</Text>
            <Text style={styles.current}>Estequiometria</Text>
          </View>

          <Text style={[styles.title, { color: theme.color }]}>
            Estequiometria
          </Text>
          <Text style={styles.subtitle}>
            Balanceamento exato, massa molar, conversões e reagente limitante.
          </Text>

          <FavoriteToggle
            resourceId={catalogItem?.resourceId || 'calc:quimica:estequiometria'}
            resourceType="calculation"
            nome="Estequiometria"
            descricao={catalogItem?.detail}
            metadata={{ route: '/calculator/estequiometria', area: 'quimica' }}
            theme={theme}
          />

          <View style={[styles.card, { borderTopColor: theme.color }]}>
            <CalculationTypeSelector
              label="Operação"
              value={type}
              options={OPERATIONS}
              onChange={handleSelectType}
              disabled={loading}
              theme={theme}
            />

            {type !== 'massa-molar' && type !== 'conversao' ? (
              <View style={styles.fieldGroup}>
                <FormInput
                  label="Equação química"
                  placeholder="Ex.: H2 + O2 -> H2O"
                  value={equacao}
                  onChangeText={(v) => {
                    setEquacao(v);
                    resetOutputs();
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!loading}
                />
                <View style={styles.quickRow}>
                  {QUICK_EQUATIONS.map((eq) => (
                    <Pressable
                      key={eq}
                      accessibilityRole="button"
                      onPress={() => {
                        setEquacao(eq);
                        resetOutputs();
                      }}
                      style={[styles.quickChip, { borderColor: theme.color }]}
                    >
                      <Text style={[styles.quickChipText, { color: theme.dark }]}>
                        {eq}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}

            {type === 'massa-molar' ? (
              <FormInput
                label="Fórmula química"
                placeholder="Ex.: CaCO3, H2SO4, C6H12O6"
                value={formula}
                onChangeText={(v) => {
                  setFormula(v);
                  resetOutputs();
                }}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!loading}
              />
            ) : null}

            {type === 'conversao' ? (
              <View style={styles.fieldGroup}>
                <ChoiceChips
                  label="Direção"
                  value={direcao}
                  options={[
                    { value: 'gramas-para-mols', label: 'Gramas → Mols' },
                    { value: 'mols-para-gramas', label: 'Mols → Gramas' },
                  ]}
                  onChange={(v) => {
                    setDirecao(v);
                    resetOutputs();
                  }}
                  disabled={loading}
                  color={theme.color}
                />
                <FormInput
                  label={
                    direcao === 'gramas-para-mols'
                      ? 'Massa (g)'
                      : 'Quantidade de matéria (mol)'
                  }
                  placeholder={
                    direcao === 'gramas-para-mols' ? 'Ex.: 36.03' : 'Ex.: 2'
                  }
                  value={quantidadeConv}
                  onChangeText={(v) => {
                    setQuantidadeConv(v);
                    resetOutputs();
                  }}
                  keyboardType="decimal-pad"
                  editable={!loading}
                />
                <FormInput
                  label="Fórmula química (opcional se informar massa molar)"
                  placeholder="Ex.: H2O"
                  value={formula}
                  onChangeText={(v) => {
                    setFormula(v);
                    resetOutputs();
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!loading}
                />
                <FormInput
                  label="Massa molar (g/mol) (opcional se informar fórmula)"
                  placeholder="Ex.: 18.015"
                  value={massaMolarInput}
                  onChangeText={(v) => {
                    setMassaMolarInput(v);
                    resetOutputs();
                  }}
                  keyboardType="decimal-pad"
                  editable={!loading}
                />
              </View>
            ) : null}

            {type === 'proporcao-molar' ? (
              <View style={styles.fieldGroup}>
                <FormInput
                  label="Espécie de origem"
                  placeholder="Ex.: O2"
                  value={especieOrigem}
                  onChangeText={(v) => {
                    setEspecieOrigem(v);
                    resetOutputs();
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!loading}
                />
                <FormInput
                  label="Espécie de destino"
                  placeholder="Ex.: H2O"
                  value={especieDestino}
                  onChangeText={(v) => {
                    setEspecieDestino(v);
                    resetOutputs();
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!loading}
                />
                <FormInput
                  label="Quantidade de mols da origem (mol)"
                  placeholder="Ex.: 1.5"
                  value={quantidadeMols}
                  onChangeText={(v) => {
                    setQuantidadeMols(v);
                    resetOutputs();
                  }}
                  keyboardType="decimal-pad"
                  editable={!loading}
                />
              </View>
            ) : null}

            {type === 'massa-teorica' ? (
              <View style={styles.fieldGroup}>
                <FormInput
                  label="Reagente"
                  placeholder="Ex.: H2"
                  value={reagente}
                  onChangeText={(v) => {
                    setReagente(v);
                    resetOutputs();
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!loading}
                />
                <FormInput
                  label="Produto"
                  placeholder="Ex.: H2O"
                  value={produto}
                  onChangeText={(v) => {
                    setProduto(v);
                    resetOutputs();
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!loading}
                />
                <ChoiceChips
                  label="Informar quantidade do reagente em"
                  value={theoreticalMode}
                  options={[
                    { value: 'massa', label: 'Massa (g)' },
                    { value: 'mols', label: 'Mols (mol)' },
                  ]}
                  onChange={(v) => {
                    setTheoreticalMode(v);
                    resetOutputs();
                  }}
                  disabled={loading}
                  color={theme.color}
                />
                <FormInput
                  label={
                    theoreticalMode === 'massa'
                      ? 'Massa do reagente (g)'
                      : 'Mols do reagente (mol)'
                  }
                  placeholder={theoreticalMode === 'massa' ? 'Ex.: 4.032' : 'Ex.: 2'}
                  value={theoreticalAmount}
                  onChangeText={(v) => {
                    setTheoreticalAmount(v);
                    resetOutputs();
                  }}
                  keyboardType="decimal-pad"
                  editable={!loading}
                />
              </View>
            ) : null}

            {type === 'reagente-limitante' ? (
              <View style={styles.fieldGroup}>
                <View style={styles.rowBetween}>
                  <Text style={styles.sectionTitle}>Reagentes disponíveis</Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={fillReactantsFromEquation}
                    style={[styles.inlineAction, { borderColor: theme.color }]}
                  >
                    <Text style={[styles.inlineActionText, { color: theme.dark }]}>
                      Preencher da equação
                    </Text>
                  </Pressable>
                </View>

                {reactants.map((row, index) => (
                  <View key={row.id} style={styles.dynamicCard}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.dynamicTitle}>
                        Reagente {index + 1}
                      </Text>
                      {reactants.length > 1 ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Remover reagente ${index + 1}`}
                          onPress={() => {
                            setReactants((prev) =>
                              prev.filter((item) => item.id !== row.id),
                            );
                            resetOutputs();
                          }}
                        >
                          <Text style={styles.removeLink}>Remover</Text>
                        </Pressable>
                      ) : null}
                    </View>
                    <FormInput
                      label="Fórmula"
                      placeholder="Ex.: H2"
                      value={row.formula}
                      onChangeText={(v) => updateReactant(row.id, { formula: v })}
                      autoCapitalize="none"
                      autoCorrect={false}
                      editable={!loading}
                    />
                    <ChoiceChips
                      label="Unidade"
                      value={row.mode}
                      options={[
                        { value: 'massa', label: 'Massa (g)' },
                        { value: 'mols', label: 'Mols (mol)' },
                      ]}
                      onChange={(v) => updateReactant(row.id, { mode: v })}
                      disabled={loading}
                      color={theme.color}
                    />
                    <FormInput
                      label={row.mode === 'massa' ? 'Massa (g)' : 'Mols (mol)'}
                      placeholder={row.mode === 'massa' ? 'Ex.: 4' : 'Ex.: 2'}
                      value={row.amount}
                      onChangeText={(v) => updateReactant(row.id, { amount: v })}
                      keyboardType="decimal-pad"
                      editable={!loading}
                    />
                  </View>
                ))}

                <PrimaryButton
                  title="+ Adicionar reagente"
                  variant="outline"
                  onPress={() => {
                    setReactants((prev) => [...prev, createReactantRow()]);
                    resetOutputs();
                  }}
                  disabled={loading}
                  color={theme.color}
                />

                <FormInput
                  label="Produto alvo (opcional)"
                  placeholder="Ex.: H2O"
                  value={produtoAlvo}
                  onChangeText={(v) => {
                    setProdutoAlvo(v);
                    resetOutputs();
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!loading}
                />
              </View>
            ) : null}

            <CalculationGuide
              guide={GUIDES[type]}
              onUseExample={useExample}
              disabled={loading}
              theme={theme}
            />

            <ErrorMessage message={error} />

            <PrimaryButton
              title="Calcular"
              onPress={submit}
              loading={loading}
              color={theme.color}
              darkColor={theme.dark}
            />
            <PrimaryButton
              title="Limpar campos"
              variant="outline"
              onPress={clearFields}
              disabled={loading}
              color={theme.color}
            />
          </View>

          <MathApiResultCard result={result} theme={theme}>
            {result?.equacaoBalanceada && type !== 'balanceamento' ? (
              <View style={styles.extraPanel}>
                <Text style={styles.extraTitle}>Equação balanceada</Text>
                <Text selectable style={styles.highlightText}>
                  {result.equacaoBalanceada}
                </Text>
              </View>
            ) : null}

            {conservationEntries.length ? (
              <View style={styles.extraPanel}>
                <Text style={styles.extraTitle}>Conservação de átomos</Text>
                {conservationEntries.map(([element, info]) => (
                  <View key={element} style={styles.tableRow}>
                    <Text style={styles.tableKey}>{element}</Text>
                    <Text style={styles.tableCell}>
                      Reagentes: {info.reagentes} | Produtos: {info.produtos}
                    </Text>
                    <Text style={styles.tableOk}>
                      {info.conservado ? 'OK' : '—'}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            {Array.isArray(result?.composicao) && result.composicao.length ? (
              <View style={styles.extraPanel}>
                <Text style={styles.extraTitle}>Composição elementar</Text>
                {result.composicao.map((entry) => (
                  <View key={entry.elemento} style={styles.tableRow}>
                    <Text style={styles.tableKey}>{entry.elemento}</Text>
                    <Text style={styles.tableCell}>
                      {entry.quantidade} × {entry.massaAtomica}
                    </Text>
                    <Text style={styles.tableOk}>{entry.subtotal} g/mol</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {Array.isArray(result?.analiseReagentes) &&
            result.analiseReagentes.length ? (
              <View style={styles.extraPanel}>
                <Text style={styles.extraTitle}>Análise dos reagentes</Text>
                {result.analiseReagentes.map((item) => (
                  <View key={item.formula} style={styles.analysisRow}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.tableKey}>{item.formula}</Text>
                      <Text
                        style={[
                          styles.statusTag,
                          item.limitante ? styles.limitanteTag : styles.excessoTag,
                        ]}
                      >
                        {item.limitante ? 'Limitante' : 'Em excesso'}
                      </Text>
                    </View>
                    <Text style={styles.detailText}>
                      Disponível: {item.molsDisponiveis} mol ({item.massaDisponivelG} g)
                    </Text>
                    <Text style={styles.detailText}>
                      Consumido: {item.molsConsumidos} mol ({item.massaConsumidaG} g)
                    </Text>
                    {!item.limitante ? (
                      <Text style={styles.detailText}>
                        Excesso: {item.molsExcesso} mol ({item.massaExcessoG} g)
                      </Text>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}

            {Array.isArray(result?.produtosGerados) &&
            result.produtosGerados.length ? (
              <View style={styles.extraPanel}>
                <Text style={styles.extraTitle}>Produtos gerados</Text>
                {result.produtosGerados.map((item) => (
                  <View key={item.formula} style={styles.tableRow}>
                    <Text style={styles.tableKey}>{item.formula}</Text>
                    <Text style={styles.tableCell}>{item.molsGerados} mol</Text>
                    <Text style={styles.tableOk}>{item.massaGeradaG} g</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </MathApiResultCard>

          <CeosFooter />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, padding: 20, paddingBottom: 0, gap: 15 },
  breadcrumb: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 7,
  },
  link: { color: colors.chemistry, fontSize: 13, fontWeight: '700' },
  separator: { color: colors.muted },
  current: { color: colors.muted, fontSize: 13 },
  title: { fontSize: 28, fontWeight: '800', textAlign: 'center' },
  subtitle: { color: colors.muted, textAlign: 'center', lineHeight: 21 },
  card: {
    backgroundColor: colors.surface,
    borderTopWidth: 4,
    borderRadius: 16,
    padding: 18,
    gap: 14,
    ...shadow,
  },
  fieldGroup: { gap: 12 },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: colors.surfaceTint,
  },
  quickChipText: { fontSize: 12, fontWeight: '700' },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  sectionTitle: { color: colors.text, fontSize: 14, fontWeight: '800' },
  inlineAction: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: colors.surfaceTint,
  },
  inlineActionText: { fontSize: 12, fontWeight: '800' },
  dynamicCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
    gap: 10,
    backgroundColor: colors.surfaceTintLight,
  },
  dynamicTitle: { color: colors.text, fontWeight: '800', fontSize: 13 },
  removeLink: { color: colors.danger, fontWeight: '700', fontSize: 13 },
  extraPanel: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 8,
    ...shadow,
  },
  extraTitle: { color: colors.text, fontSize: 14, fontWeight: '800' },
  highlightText: { color: colors.chemistry, fontSize: 16, fontWeight: '800' },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: 6,
    gap: 8,
  },
  tableKey: { color: colors.text, fontWeight: '800', minWidth: 44 },
  tableCell: { color: colors.muted, flex: 1, fontSize: 13 },
  tableOk: { color: colors.success, fontWeight: '800', fontSize: 13 },
  analysisRow: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  statusTag: {
    fontSize: 12,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
  limitanteTag: { backgroundColor: colors.dangerSoft, color: colors.danger },
  excessoTag: { backgroundColor: colors.successSoft, color: colors.success },
  detailText: { color: colors.muted, fontSize: 13 },
});
