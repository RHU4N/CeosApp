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
  { value: 'calor-sensivel', label: 'Calor sensível (Q)' },
  { value: 'variacao-temperatura', label: 'Variação de temperatura (ΔT)' },
  { value: 'entalpia-reacao', label: 'Entalpia da reação (ΔH)' },
  { value: 'entalpia-formacao', label: 'Entalpia de formação (ΔHf)' },
  { value: 'classificar-processo', label: 'Classificar processo' },
];

const SIGNED_KEYBOARD = Platform.select({
  ios: 'numbers-and-punctuation',
  default: 'default',
});

const PROCESS_BADGES = {
  endotermico: { label: 'Endotérmico (absorve)', bg: colors.mathSoft, color: colors.mathDark },
  exotermico: { label: 'Exotérmico (libera)', bg: colors.dangerSoft, color: colors.danger },
  isotermico: { label: 'Isotérmico', bg: colors.primarySoft, color: colors.primaryDark },
  atermico: { label: 'Atérmico (ΔH = 0)', bg: colors.primarySoft, color: colors.primaryDark },
};

const GUIDES = {
  'calor-sensivel': {
    formula: 'Q = m · c · (Tf − Ti) = m · c · ΔT',
    explanation: 'Informe massa (g), calor específico (J/g·°C) e Ti/Tf ou ΔT.',
    result: 'm=200, c=4.18, Ti=20, Tf=30  ⇒  8360 J (8.36 kJ)',
  },
  'variacao-temperatura': {
    formula: 'ΔT = Q / (m · c)',
    explanation: 'Calcula ΔT a partir do calor em J ou kJ e, opcionalmente, a temperatura final Tf.',
    result: 'Q=8360 J, m=200, c=4.18, Ti=20  ⇒  10 °C (Tf = 30 °C)',
  },
  'entalpia-reacao': {
    formula: 'ΔH = H_produtos − H_reagentes  ou  ΔH = ΔH_molar · n',
    explanation: 'Calcule a variação de entalpia pela diferença Hprod − Hreag ou por entalpia molar.',
    result: 'Hprod=-393.5, Hreag=0  ⇒  -393.5 kJ (exotérmico)',
  },
  'entalpia-formacao': {
    formula: 'ΔH = Σ[n · ΔHf(produtos)] − Σ[n · ΔHf(reagentes)]',
    explanation: 'Adicione reagentes e produtos com coeficiente estequiométrico e ΔHf° (kJ/mol).',
    result: 'CH4 + 2 O2 → CO2 + 2 H2O  ⇒  -890.3 kJ/mol',
  },
  'classificar-processo': {
    formula: 'ΔH < 0 ou Q < 0: exotérmico · ΔH > 0 ou Q > 0: endotérmico',
    explanation: 'Classifica o processo termodinâmico a partir do sinal de ΔH (kJ) ou calor Q (J).',
    result: 'ΔH = -285.8 kJ  ⇒  exotérmico',
  },
};

function createSpeciesRow(substancia, coeficiente, entalpiaFormacao) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    substancia,
    coeficiente,
    entalpiaFormacao,
  };
}

export default function TermoquimicaScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { speak } = useTTS();
  const theme = getAreaTheme('quimica');
  const catalogItem = getCalculatorByKey('termoquimica');

  const [type, setType] = useState('calor-sensivel');
  const [heatInputMode, setHeatInputMode] = useState('temperaturas');
  const [massa, setMassa] = useState('');
  const [calorEspecifico, setCalorEspecifico] = useState('');
  const [temperaturaInicial, setTemperaturaInicial] = useState('');
  const [temperaturaFinal, setTemperaturaFinal] = useState('');
  const [deltaT, setDeltaT] = useState('');

  const [calor, setCalor] = useState('');
  const [unidadeCalor, setUnidadeCalor] = useState('J');

  const [enthalpyMode, setEnthalpyMode] = useState('padrao');
  const [entalpiaProdutos, setEntalpiaProdutos] = useState('');
  const [entalpiaReagentes, setEntalpiaReagentes] = useState('');
  const [entalpiaMolar, setEntalpiaMolar] = useState('');
  const [moles, setMoles] = useState('');

  const [reagentesList, setReagentesList] = useState([
    createSpeciesRow('CH4', '1', ''),
  ]);
  const [produtosList, setProdutosList] = useState([
    createSpeciesRow('CO2', '1', ''),
  ]);

  const [classifyMode, setClassifyMode] = useState('deltaH');
  const [deltaHInput, setDeltaHInput] = useState('');
  const [calorClassifyInput, setCalorClassifyInput] = useState('');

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
    if (type === 'calor-sensivel') {
      setHeatInputMode('temperaturas');
      setMassa('200');
      setCalorEspecifico('4,18');
      setTemperaturaInicial('20');
      setTemperaturaFinal('30');
      setDeltaT('');
      return;
    }
    if (type === 'variacao-temperatura') {
      setUnidadeCalor('J');
      setCalor('8360');
      setMassa('200');
      setCalorEspecifico('4,18');
      setTemperaturaInicial('20');
      return;
    }
    if (type === 'entalpia-reacao') {
      if (enthalpyMode === 'molar') {
        setEntalpiaMolar('-890,3');
        setMoles('2');
      } else {
        setEnthalpyMode('padrao');
        setEntalpiaProdutos('-393,5');
        setEntalpiaReagentes('0');
      }
      return;
    }
    if (type === 'entalpia-formacao') {
      setReagentesList([
        createSpeciesRow('CH4', '1', '-74,8'),
        createSpeciesRow('O2', '2', '0'),
      ]);
      setProdutosList([
        createSpeciesRow('CO2', '1', '-393,5'),
        createSpeciesRow('H2O', '2', '-285,8'),
      ]);
      return;
    }
    setClassifyMode('deltaH');
    setDeltaHInput('-285,8');
    setCalorClassifyInput('');
  }

  function clearFields() {
    setMassa('');
    setCalorEspecifico('');
    setTemperaturaInicial('');
    setTemperaturaFinal('');
    setDeltaT('');
    setCalor('');
    setEntalpiaProdutos('');
    setEntalpiaReagentes('');
    setEntalpiaMolar('');
    setMoles('');
    setReagentesList([createSpeciesRow('', '1', '')]);
    setProdutosList([createSpeciesRow('', '1', '')]);
    setDeltaHInput('');
    setCalorClassifyInput('');
    resetOutputs();
  }

  function updateFormationRow(setter, id, patch) {
    setter((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    );
    resetOutputs();
  }

  function parseFormationList(list, groupLabel) {
    /* istanbul ignore if -- cada lista mantém ao menos uma linha: a remoção só aparece com duas ou mais */
    if (!list.length) {
      throw new Error(`Adicione ao menos uma substância em ${groupLabel}.`);
    }
    return list.map((row, idx) => {
      const substancia = row.substancia.trim();
      const coeficiente = parseNumericInput(row.coeficiente);
      const entalpiaFormacao = parseNumericInput(row.entalpiaFormacao);
      if (!substancia) {
        throw new Error(`Informe a substância ${idx + 1} de ${groupLabel}.`);
      }
      if (coeficiente === null || coeficiente <= 0) {
        throw new Error(
          `Informe um coeficiente positivo para ${substancia} (${groupLabel}).`,
        );
      }
      if (entalpiaFormacao === null) {
        throw new Error(
          `Informe ΔHf° numérico para ${substancia} (${groupLabel}).`,
        );
      }
      return { substancia, coeficiente, entalpiaFormacao };
    });
  }

  function buildPayload() {
    if (type === 'calor-sensivel') {
      const m = parseNumericInput(massa);
      const c = parseNumericInput(calorEspecifico);
      if (m === null || m <= 0) {
        throw new Error('Informe uma massa positiva (g).');
      }
      if (c === null || c <= 0) {
        throw new Error('Informe um calor específico positivo (J/g·°C).');
      }

      if (heatInputMode === 'temperaturas') {
        const ti = parseNumericInput(temperaturaInicial);
        const tf = parseNumericInput(temperaturaFinal);
        if (ti === null || tf === null) {
          throw new Error('Informe as temperaturas inicial (Ti) e final (Tf).');
        }
        return {
          massa: m,
          calorEspecifico: c,
          temperaturaInicial: ti,
          temperaturaFinal: tf,
        };
      }

      const dt = parseNumericInput(deltaT);
      if (dt === null) {
        throw new Error('Informe a variação de temperatura ΔT.');
      }
      return { massa: m, calorEspecifico: c, deltaT: dt };
    }

    if (type === 'variacao-temperatura') {
      const q = parseNumericInput(calor);
      const m = parseNumericInput(massa);
      const c = parseNumericInput(calorEspecifico);
      if (q === null) throw new Error('Informe o calor trocado (Q).');
      if (m === null || m <= 0) throw new Error('Informe uma massa positiva (g).');
      if (c === null || c <= 0) {
        throw new Error('Informe um calor específico positivo (J/g·°C).');
      }
      const ti = temperaturaInicial.trim()
        ? parseNumericInput(temperaturaInicial)
        : null;
      if (temperaturaInicial.trim() && ti === null) {
        throw new Error('Informe uma temperatura inicial numérica válida.');
      }
      return {
        calor: q,
        unidadeCalor,
        massa: m,
        calorEspecifico: c,
        ...(ti !== null ? { temperaturaInicial: ti } : {}),
      };
    }

    if (type === 'entalpia-reacao') {
      if (enthalpyMode === 'padrao') {
        const hp = parseNumericInput(entalpiaProdutos);
        const hr = parseNumericInput(entalpiaReagentes);
        if (hp === null || hr === null) {
          throw new Error(
            'Informe a entalpia dos produtos e a entalpia dos reagentes (kJ).',
          );
        }
        return { entalpiaProdutos: hp, entalpiaReagentes: hr };
      }

      const hm = parseNumericInput(entalpiaMolar);
      const n = parseNumericInput(moles);
      if (hm === null) throw new Error('Informe a entalpia molar (kJ/mol).');
      if (n === null || n < 0) {
        throw new Error('Informe uma quantidade de mols não negativa.');
      }
      return { entalpiaMolar: hm, moles: n };
    }

    if (type === 'entalpia-formacao') {
      return {
        reagentes: parseFormationList(reagentesList, 'reagentes'),
        produtos: parseFormationList(produtosList, 'produtos'),
      };
    }

    if (classifyMode === 'deltaH') {
      const dh = parseNumericInput(deltaHInput);
      if (dh === null) throw new Error('Informe o valor numérico de ΔH (kJ).');
      return { deltaH: dh };
    }

    const q = parseNumericInput(calorClassifyInput);
    if (q === null) throw new Error('Informe o valor numérico de Q (J).');
    return { calor: q };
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
      const response = await mathService.calculateThermochemistry(type, payload);
      setResult(response);
      speak('Cálculo termoquímico concluído.');

      if (user) {
        try {
          const summaryValues = Object.entries(payload)
            .map(([key, value]) =>
              `${key}=${formatResult(value)}`,
            )
            .join(', ');
          await userDataService.saveHistory({
            tipo: `Quimica:Termoquimica:${type}`,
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

  function renderFormationSection(title, rows, setter, placeholderSubstance) {
    return (
      <View style={styles.fieldGroup}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {rows.map((row, index) => (
          <View key={row.id} style={styles.dynamicCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.dynamicTitle}>
                {title.slice(0, -1)} {index + 1}
              </Text>
              {rows.length > 1 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remover ${title.slice(0, -1).toLowerCase()} ${index + 1}`}
                  onPress={() => {
                    setter((prev) => prev.filter((item) => item.id !== row.id));
                    resetOutputs();
                  }}
                >
                  <Text style={styles.removeLink}>Remover</Text>
                </Pressable>
              ) : null}
            </View>
            <FormInput
              label="Substância"
              placeholder={placeholderSubstance}
              value={row.substancia}
              onChangeText={(v) =>
                updateFormationRow(setter, row.id, { substancia: v })
              }
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loading}
            />
            <FormInput
              label="Coeficiente estequiométrico"
              placeholder="Ex.: 1"
              value={row.coeficiente}
              onChangeText={(v) =>
                updateFormationRow(setter, row.id, { coeficiente: v })
              }
              keyboardType="decimal-pad"
              editable={!loading}
            />
            <FormInput
              label="ΔHf° (kJ/mol)"
              placeholder="Ex.: -393.5"
              value={row.entalpiaFormacao}
              onChangeText={(v) =>
                updateFormationRow(setter, row.id, { entalpiaFormacao: v })
              }
              keyboardType={SIGNED_KEYBOARD}
              editable={!loading}
            />
          </View>
        ))}
        <PrimaryButton
          title={`+ Adicionar em ${title.toLowerCase()}`}
          variant="outline"
          onPress={() => {
            setter((prev) => [...prev, createSpeciesRow('', '1', '')]);
            resetOutputs();
          }}
          disabled={loading}
          color={theme.color}
        />
      </View>
    );
  }

  const processBadge = result?.processo ? PROCESS_BADGES[result.processo] : null;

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
            <Text style={styles.current}>Termoquímica</Text>
          </View>

          <Text style={[styles.title, { color: theme.color }]}>
            Termoquímica
          </Text>
          <Text style={styles.subtitle}>
            Calor sensível, variação de temperatura, entalpia e classificação de
            processos.
          </Text>

          <FavoriteToggle
            resourceId={catalogItem?.resourceId || 'calc:quimica:termoquimica'}
            resourceType="calculation"
            nome="Termoquímica"
            descricao={catalogItem?.detail}
            metadata={{ route: '/calculator/termoquimica', area: 'quimica' }}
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

            {type === 'calor-sensivel' ? (
              <View style={styles.fieldGroup}>
                <ChoiceChips
                  label="Modo de temperatura"
                  value={heatInputMode}
                  options={[
                    { value: 'temperaturas', label: 'Usar Ti e Tf' },
                    { value: 'deltaT', label: 'Informar ΔT' },
                  ]}
                  onChange={(v) => {
                    setHeatInputMode(v);
                    resetOutputs();
                  }}
                  disabled={loading}
                  color={theme.color}
                />
                <FormInput
                  label="Massa (g)"
                  placeholder="Ex.: 200"
                  value={massa}
                  onChangeText={(v) => {
                    setMassa(v);
                    resetOutputs();
                  }}
                  keyboardType="decimal-pad"
                  editable={!loading}
                />
                <FormInput
                  label="Calor específico c (J/g·°C)"
                  placeholder="Ex.: 4.18"
                  value={calorEspecifico}
                  onChangeText={(v) => {
                    setCalorEspecifico(v);
                    resetOutputs();
                  }}
                  keyboardType="decimal-pad"
                  editable={!loading}
                />
                {heatInputMode === 'temperaturas' ? (
                  <>
                    <FormInput
                      label="Temperatura inicial Ti (°C)"
                      placeholder="Ex.: 20"
                      value={temperaturaInicial}
                      onChangeText={(v) => {
                        setTemperaturaInicial(v);
                        resetOutputs();
                      }}
                      keyboardType={SIGNED_KEYBOARD}
                      editable={!loading}
                    />
                    <FormInput
                      label="Temperatura final Tf (°C)"
                      placeholder="Ex.: 30"
                      value={temperaturaFinal}
                      onChangeText={(v) => {
                        setTemperaturaFinal(v);
                        resetOutputs();
                      }}
                      keyboardType={SIGNED_KEYBOARD}
                      editable={!loading}
                    />
                  </>
                ) : (
                  <FormInput
                    label="Variação de temperatura ΔT (°C)"
                    placeholder="Ex.: 10"
                    value={deltaT}
                    onChangeText={(v) => {
                      setDeltaT(v);
                      resetOutputs();
                    }}
                    keyboardType={SIGNED_KEYBOARD}
                    editable={!loading}
                  />
                )}
              </View>
            ) : null}

            {type === 'variacao-temperatura' ? (
              <View style={styles.fieldGroup}>
                <ChoiceChips
                  label="Unidade do calor (Q)"
                  value={unidadeCalor}
                  options={[
                    { value: 'J', label: 'Joules (J)' },
                    { value: 'kJ', label: 'Quilojoules (kJ)' },
                  ]}
                  onChange={(v) => {
                    setUnidadeCalor(v);
                    resetOutputs();
                  }}
                  disabled={loading}
                  color={theme.color}
                />
                <FormInput
                  label={`Calor trocado Q (${unidadeCalor})`}
                  placeholder={unidadeCalor === 'J' ? 'Ex.: 8360' : 'Ex.: 8.36'}
                  value={calor}
                  onChangeText={(v) => {
                    setCalor(v);
                    resetOutputs();
                  }}
                  keyboardType={SIGNED_KEYBOARD}
                  editable={!loading}
                />
                <FormInput
                  label="Massa (g)"
                  placeholder="Ex.: 200"
                  value={massa}
                  onChangeText={(v) => {
                    setMassa(v);
                    resetOutputs();
                  }}
                  keyboardType="decimal-pad"
                  editable={!loading}
                />
                <FormInput
                  label="Calor específico c (J/g·°C)"
                  placeholder="Ex.: 4.18"
                  value={calorEspecifico}
                  onChangeText={(v) => {
                    setCalorEspecifico(v);
                    resetOutputs();
                  }}
                  keyboardType="decimal-pad"
                  editable={!loading}
                />
                <FormInput
                  label="Temperatura inicial Ti (°C) (opcional)"
                  placeholder="Ex.: 20"
                  value={temperaturaInicial}
                  onChangeText={(v) => {
                    setTemperaturaInicial(v);
                    resetOutputs();
                  }}
                  keyboardType={SIGNED_KEYBOARD}
                  editable={!loading}
                />
              </View>
            ) : null}

            {type === 'entalpia-reacao' ? (
              <View style={styles.fieldGroup}>
                <ChoiceChips
                  label="Método"
                  value={enthalpyMode}
                  options={[
                    { value: 'padrao', label: 'Hprod − Hreag' },
                    { value: 'molar', label: 'Entalpia molar' },
                  ]}
                  onChange={(v) => {
                    setEnthalpyMode(v);
                    resetOutputs();
                  }}
                  disabled={loading}
                  color={theme.color}
                />
                {enthalpyMode === 'padrao' ? (
                  <>
                    <FormInput
                      label="Entalpia dos produtos (kJ)"
                      placeholder="Ex.: -393.5"
                      value={entalpiaProdutos}
                      onChangeText={(v) => {
                        setEntalpiaProdutos(v);
                        resetOutputs();
                      }}
                      keyboardType={SIGNED_KEYBOARD}
                      editable={!loading}
                    />
                    <FormInput
                      label="Entalpia dos reagentes (kJ)"
                      placeholder="Ex.: 0"
                      value={entalpiaReagentes}
                      onChangeText={(v) => {
                        setEntalpiaReagentes(v);
                        resetOutputs();
                      }}
                      keyboardType={SIGNED_KEYBOARD}
                      editable={!loading}
                    />
                  </>
                ) : (
                  <>
                    <FormInput
                      label="Entalpia molar (kJ/mol)"
                      placeholder="Ex.: -890.3"
                      value={entalpiaMolar}
                      onChangeText={(v) => {
                        setEntalpiaMolar(v);
                        resetOutputs();
                      }}
                      keyboardType={SIGNED_KEYBOARD}
                      editable={!loading}
                    />
                    <FormInput
                      label="Quantidade de matéria (mol)"
                      placeholder="Ex.: 2"
                      value={moles}
                      onChangeText={(v) => {
                        setMoles(v);
                        resetOutputs();
                      }}
                      keyboardType="decimal-pad"
                      editable={!loading}
                    />
                  </>
                )}
              </View>
            ) : null}

            {type === 'entalpia-formacao' ? (
              <View style={styles.fieldGroup}>
                {renderFormationSection(
                  'Reagentes',
                  reagentesList,
                  setReagentesList,
                  'Ex.: CH4',
                )}
                {renderFormationSection(
                  'Produtos',
                  produtosList,
                  setProdutosList,
                  'Ex.: CO2',
                )}
              </View>
            ) : null}

            {type === 'classificar-processo' ? (
              <View style={styles.fieldGroup}>
                <ChoiceChips
                  label="Grandeza informada"
                  value={classifyMode}
                  options={[
                    { value: 'deltaH', label: 'Variação de entalpia (ΔH)' },
                    { value: 'calor', label: 'Calor trocado (Q)' },
                  ]}
                  onChange={(v) => {
                    setClassifyMode(v);
                    resetOutputs();
                  }}
                  disabled={loading}
                  color={theme.color}
                />
                {classifyMode === 'deltaH' ? (
                  <FormInput
                    label="ΔH (kJ)"
                    placeholder="Ex.: -285.8"
                    value={deltaHInput}
                    onChangeText={(v) => {
                      setDeltaHInput(v);
                      resetOutputs();
                    }}
                    keyboardType={SIGNED_KEYBOARD}
                    editable={!loading}
                  />
                ) : (
                  <FormInput
                    label="Calor absorvido Q (J)"
                    placeholder="Ex.: 8360"
                    value={calorClassifyInput}
                    onChangeText={(v) => {
                      setCalorClassifyInput(v);
                      resetOutputs();
                    }}
                    keyboardType={SIGNED_KEYBOARD}
                    editable={!loading}
                  />
                )}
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

          <MathApiResultCard
            result={result}
            theme={theme}
            badge={processBadge}
          />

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
  sectionTitle: { color: colors.text, fontSize: 14, fontWeight: '800' },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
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
});
