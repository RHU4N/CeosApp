import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ChoiceChips } from '../../components/ChoiceChips';
import { FavoriteToggle } from '../../components/FavoriteToggle';
import {
  EmptyState,
  ErrorMessage,
  LoadingState,
} from '../../components/Feedback';
import { FormInput } from '../../components/FormInput';
import { parseNumericInput } from '../../components/MathApiResultCard';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { colors, getAreaTheme, shadow } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { extractFormulaVariables } from '../../domain/customFunctions/formulaVariables';
import { localizeDecimals } from '../../domain/formatResult';
import { userDataService } from '../../services/userDataService';

const CATEGORIES = [
  { value: 'matematica', label: 'Matemática' },
  { value: 'fisica', label: 'Física' },
  { value: 'quimica', label: 'Química' },
  { value: 'financeira', label: 'Financeira' },
  { value: 'outro', label: 'Outro' },
];

const SIGNED_KEYBOARD = Platform.select({
  ios: 'numbers-and-punctuation',
  default: 'default',
});

function createParamRow(
  nome = '',
  descricao = '',
  obrigatorio = true,
) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    nome,
    tipo: 'number',
    descricao,
    obrigatorio,
  };
}

function normalizeParamRows(parametros = []) {
  if (!Array.isArray(parametros)) return [];
  return parametros.map((p) =>
    createParamRow(
      String(p?.nome || ''),
      String(p?.descricao || ''),
      p?.obrigatorio !== false,
    ),
  );
}

function getCategoryTheme(categoria) {
  if (categoria === 'financeira') return getAreaTheme('matematica');
  return getAreaTheme(categoria);
}

export default function CustomFunctionsScreen() {
  const { user } = useAuth();
  const params = useLocalSearchParams();
  const requestedId = Array.isArray(params?.id) ? params.id[0] : params?.id;

  const scrollRef = useRef(null);
  const handledParamIdRef = useRef('');

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  // Form state (ST41.06 & ST41.07)
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [categoria, setCategoria] = useState('matematica');
  const [tipo, setTipo] = useState('formula');
  const [formula, setFormula] = useState('');
  const [paramRows, setParamRows] = useState([]);
  const [formError, setFormError] = useState('');
  const [validationMessage, setValidationMessage] = useState('');
  const [validating, setValidating] = useState(false);
  const [saving, setSaving] = useState(false);

  // Execution state (ST41.09)
  const [executingItem, setExecutingItem] = useState(null);
  const [execInputs, setExecInputs] = useState({});
  const [execResult, setExecResult] = useState(null);
  const [execError, setExecError] = useState('');
  const [executing, setExecuting] = useState(false);

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    try {
      const list = await userDataService.getCustomFunctions();
      const normalized = Array.isArray(list) ? list : [];
      setItems(normalized);
      setError('');
      return normalized;
    } catch (nextError) {
      setError(nextError.message || 'Não foi possível carregar as funções.');
      return [];
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      return () => {
        handledParamIdRef.current = '';
      };
    }, [load]),
  );

  const openExecution = useCallback((item) => {
    setExecutingItem(item);
    setExecInputs({});
    setExecResult(null);
    setExecError('');
    setTimeout(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }, 60);
  }, []);

  useEffect(() => {
    if (!requestedId || loading) return;
    if (handledParamIdRef.current === requestedId) return;

    let cancelled = false;
    const match = items.find((item) => item.id === String(requestedId));
    if (match) {
      handledParamIdRef.current = requestedId;
      Promise.resolve().then(() => {
        /* istanbul ignore else -- guarda contra desmontagem entre o efeito e a microtarefa */
        if (!cancelled) openExecution(match);
      });
      return () => {
        cancelled = true;
      };
    }

    userDataService
      .getCustomFunction(String(requestedId))
      .then((found) => {
        if (!cancelled && found) {
          handledParamIdRef.current = requestedId;
          setItems((prev) =>
            prev.some((i) => i.id === found.id) ? prev : [found, ...prev],
          );
          openExecution(found);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [requestedId, loading, items, openExecution]);

  function resetForm() {
    setEditingId(null);
    setNome('');
    setDescricao('');
    setCategoria('matematica');
    setTipo('formula');
    setFormula('');
    setParamRows([]);
    setFormError('');
    setValidationMessage('');
  }

  function startCreate() {
    if (formOpen && !editingId) {
      setFormOpen(false);
      return;
    }
    resetForm();
    setFormOpen(true);
  }

  function startEdit(item) {
    setEditingId(item.id);
    setNome(item.nome || '');
    setDescricao(item.descricao || '');
    setCategoria(item.categoria || 'matematica');
    setTipo(item.tipo || 'formula');
    setFormula(item.formula || '');
    setParamRows(normalizeParamRows(item.parametros));
    setFormError('');
    setValidationMessage('');
    setFormOpen(true);
    setTimeout(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }, 60);
  }

  function buildCleanParameters() {
    return paramRows
      .map((row) => ({
        nome: row.nome.trim(),
        tipo: 'number',
        ...(row.descricao.trim() ? { descricao: row.descricao.trim() } : {}),
        obrigatorio: row.obrigatorio !== false,
      }))
      .filter((p) => p.nome);
  }

  function detectFromFormula() {
    setFormError('');
    setValidationMessage('');
    const detected = extractFormulaVariables(formula);
    if (!detected.length) {
      setValidationMessage(
        'Nenhuma variável detectada na fórmula (constantes como pi e e são automáticas).',
      );
      return;
    }
    setParamRows((prev) => {
      const existingByName = new Map(
        prev
          .filter((p) => p.nome.trim())
          .map((p) => [p.nome.trim(), p]),
      );
      const next = detected.map((varName) => {
        const existing = existingByName.get(varName);
        if (existing) return existing;
        return createParamRow(varName, '', true);
      });
      const extraManual = prev.filter(
        (p) => p.nome.trim() && !detected.includes(p.nome.trim()),
      );
      return [...next, ...extraManual];
    });
    setValidationMessage(`Variáveis detectadas: ${detected.join(', ')}`);
  }

  async function validateOnApi() {
    setFormError('');
    setValidationMessage('');
    if (!formula.trim()) {
      setFormError('Informe uma fórmula antes de validar.');
      return;
    }
    setValidating(true);
    try {
      const response = await userDataService.validateCustomFunction({
        formula: formula.trim(),
        parametros: buildCleanParameters(),
      });
      const detected = Array.isArray(response?.variaveisDetectadas)
        ? response.variaveisDetectadas
        : [];
      setValidationMessage(
        detected.length
          ? `Fórmula válida! Variáveis: ${detected.join(', ')}`
          : 'Fórmula válida (sem variáveis).',
      );
    } catch (nextError) {
      setFormError(nextError.message || 'Fórmula inválida.');
    } finally {
      setValidating(false);
    }
  }

  async function saveFunction() {
    setFormError('');
    setValidationMessage('');

    const cleanName = nome.trim();
    const cleanFormula = formula.trim();
    const cleanTipo = tipo.trim() || 'formula';
    const cleanParams = buildCleanParameters();

    if (cleanName.length < 3 || cleanName.length > 100) {
      setFormError('O nome deve ter entre 3 e 100 caracteres.');
      return;
    }
    if (!cleanFormula) {
      setFormError('Informe a expressão da fórmula.');
      return;
    }
    const seenNames = new Set();
    for (const p of cleanParams) {
      if (seenNames.has(p.nome)) {
        setFormError(`Parâmetro duplicado: ${p.nome}.`);
        return;
      }
      seenNames.add(p.nome);
    }

    const payload = {
      nome: cleanName,
      descricao: descricao.trim(),
      categoria,
      tipo: cleanTipo,
      formula: cleanFormula,
      parametros: cleanParams,
    };

    setSaving(true);
    try {
      let saved;
      if (editingId) {
        saved = await userDataService.updateCustomFunction(editingId, payload);
        setItems((prev) =>
          prev.map((item) => (item.id === editingId ? saved : item)),
        );
        if (executingItem?.id === editingId) {
          setExecutingItem(saved);
          setExecResult(null);
        }
      } else {
        saved = await userDataService.createCustomFunction(payload);
        setItems((prev) => [saved, ...prev]);
      }
      resetForm();
      setFormOpen(false);
    } catch (nextError) {
      setFormError(
        nextError.message || 'Não foi possível salvar a função personalizada.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function runExecution() {
    /* istanbul ignore if -- o botão de calcular só existe com uma função aberta */
    if (!executingItem) return;
    setExecError('');
    setExecResult(null);

    const valores = {};
    const declaredParams = Array.isArray(executingItem.parametros)
      ? executingItem.parametros
      : [];

    for (const param of declaredParams) {
      const raw = execInputs[param.nome];
      const hasRaw = typeof raw === 'string' && raw.trim() !== '';
      if (!hasRaw) {
        if (param.obrigatorio !== false) {
          setExecError(`Informe um valor numérico para "${param.nome}".`);
          return;
        }
        continue;
      }
      const parsed = parseNumericInput(raw);
      if (parsed === null) {
        setExecError(`Valor inválido para "${param.nome}". Informe um número.`);
        return;
      }
      valores[param.nome] = parsed;
    }

    setExecuting(true);
    try {
      const response = await userDataService.executeCustomFunction(
        executingItem.id,
        valores,
      );
      setExecResult(response);
      setItems((prev) =>
        prev.map((item) =>
          item.id === executingItem.id
            ? { ...item, usos: response?.usos ?? (item.usos || 0) + 1 }
            : item,
        ),
      );
      setExecutingItem((prev) =>
        prev
          ? { ...prev, usos: response?.usos ?? (prev.usos || 0) + 1 }
          : prev,
      );

      if (user) {
        try {
          const paramsSummary = Object.entries(valores)
            .map(([k, v]) => `${k}=${v}`)
            .join(', ');
          await userDataService.saveHistory({
            tipo: `FuncaoPersonalizada:${executingItem.nome}`,
            valores: paramsSummary || executingItem.formula,
            resultado: String(
              response?.resultadoFormatado ?? response?.resultado ?? '',
            ),
          });
        } catch (historyError) {
          setExecError(
            historyError.message ||
              'Calculado com sucesso, mas não foi possível salvar no histórico.',
          );
        }
      }
    } catch (nextError) {
      setExecError(
        nextError.message || 'Não foi possível executar a função agora.',
      );
    } finally {
      setExecuting(false);
    }
  }

  function remove(item) {
    Alert.alert('Excluir função?', item.nome, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          try {
            await userDataService.removeCustomFunction(item.id);
            setItems((prev) => prev.filter((entry) => entry.id !== item.id));
            if (editingId === item.id) {
              resetForm();
              setFormOpen(false);
            }
            if (executingItem?.id === item.id) {
              setExecutingItem(null);
              setExecResult(null);
              setExecError('');
            }
          } catch (nextError) {
            setError(nextError.message || 'Não foi possível excluir.');
          }
        },
      },
    ]);
  }

  if (loading) {
    return (
      <Screen>
        <LoadingState label="Carregando funções..." />
      </Screen>
    );
  }

  return (
    <Screen>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.select({ ios: 'padding', default: undefined })}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => load(true)}
            />
          }
        >
          <View style={styles.header}>
            <Text style={styles.title}>Funções personalizadas</Text>
            <Text style={styles.subtitle}>
              Crie, edite e execute suas próprias fórmulas matemáticas, físicas,
              químicas ou financeiras.
            </Text>
            <PrimaryButton
              title={
                formOpen && !editingId
                  ? 'Fechar formulário'
                  : '+ Nova função personalizada'
              }
              onPress={startCreate}
              variant={formOpen && !editingId ? 'outline' : 'primary'}
            />
            <ErrorMessage message={error} />
          </View>

          {formOpen ? (
            <View style={styles.formCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardHeading}>
                  {editingId ? 'Editar função' : 'Cadastrar função'}
                </Text>
                {editingId ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      resetForm();
                      setFormOpen(false);
                    }}
                  >
                    <Text style={styles.cancelLink}>Cancelar edição</Text>
                  </Pressable>
                ) : null}
              </View>

              <FormInput
                label="Nome da função"
                placeholder="Ex.: Lei de Ohm, Juros simples..."
                value={nome}
                onChangeText={(v) => {
                  setNome(v);
                  setFormError('');
                }}
                editable={!saving}
              />

              <FormInput
                label="Descrição (opcional)"
                placeholder="Para que serve esta fórmula"
                value={descricao}
                onChangeText={(v) => {
                  setDescricao(v);
                  setFormError('');
                }}
                editable={!saving}
              />

              <ChoiceChips
                label="Categoria"
                value={categoria}
                options={CATEGORIES}
                onChange={(v) => {
                  setCategoria(v);
                  setFormError('');
                }}
                disabled={saving}
              />

              <FormInput
                label="Tipo"
                placeholder="formula"
                value={tipo}
                onChangeText={(v) => {
                  setTipo(v);
                  setFormError('');
                }}
                autoCapitalize="none"
                editable={!saving}
              />

              <FormInput
                label="Fórmula"
                placeholder="Ex.: U / R  ou  m * c * (Tf - Ti)"
                value={formula}
                onChangeText={(v) => {
                  setFormula(v);
                  setFormError('');
                  setValidationMessage('');
                }}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!saving}
              />

              <Text style={styles.hint}>
                Operadores: + - * / ^ ( ). Constantes: pi, e. Funções: sqrt,
                abs, sin, cos, tan, log, ln, exp, pow, min, max, round, floor,
                ceil.
              </Text>

              <View style={styles.actionRow}>
                <PrimaryButton
                  title="Detectar da fórmula"
                  variant="outline"
                  onPress={detectFromFormula}
                  disabled={saving || validating}
                  style={styles.flexBtn}
                />
                <PrimaryButton
                  title="Validar fórmula"
                  variant="outline"
                  onPress={validateOnApi}
                  loading={validating}
                  disabled={saving}
                  style={styles.flexBtn}
                />
              </View>

              {validationMessage ? (
                <View style={styles.validBox}>
                  <Text style={styles.validText}>{validationMessage}</Text>
                </View>
              ) : null}

              <View style={styles.paramsSection}>
                <View style={styles.rowBetween}>
                  <Text style={styles.paramsTitle}>
                    Parâmetros ({paramRows.length})
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      setParamRows((prev) => [...prev, createParamRow()])
                    }
                  >
                    <Text style={styles.addParamLink}>+ Adicionar parâmetro</Text>
                  </Pressable>
                </View>

                {!paramRows.length ? (
                  <Text style={styles.hint}>
                    Use &quot;Detectar da fórmula&quot; ou adicione os parâmetros
                    manualmente.
                  </Text>
                ) : null}

                {paramRows.map((row, index) => (
                  <View key={row.id} style={styles.paramCard}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.paramHeading}>
                        Parâmetro {index + 1}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Remover parâmetro ${index + 1}`}
                        onPress={() =>
                          setParamRows((prev) =>
                            prev.filter((item) => item.id !== row.id),
                          )
                        }
                      >
                        <Text style={styles.removeLink}>Remover</Text>
                      </Pressable>
                    </View>
                    <FormInput
                      label="Nome da variável"
                      placeholder="Ex.: x, massa, taxa"
                      value={row.nome}
                      onChangeText={(v) =>
                        setParamRows((prev) =>
                          prev.map((item) =>
                            item.id === row.id ? { ...item, nome: v } : item,
                          ),
                        )
                      }
                      autoCapitalize="none"
                      autoCorrect={false}
                      editable={!saving}
                    />
                    <FormInput
                      label="Descrição (opcional)"
                      placeholder="Ex.: Massa em kg"
                      value={row.descricao}
                      onChangeText={(v) =>
                        setParamRows((prev) =>
                          prev.map((item) =>
                            item.id === row.id
                              ? { ...item, descricao: v }
                              : item,
                          ),
                        )
                      }
                      editable={!saving}
                    />
                    <View style={styles.rowBetween}>
                      <Text style={styles.switchLabel}>Obrigatório</Text>
                      <Switch
                        accessibilityLabel={`Parâmetro ${index + 1} obrigatório`}
                        value={row.obrigatorio !== false}
                        onValueChange={(val) =>
                          setParamRows((prev) =>
                            prev.map((item) =>
                              item.id === row.id
                                ? { ...item, obrigatorio: val }
                                : item,
                            ),
                          )
                        }
                      />
                    </View>
                  </View>
                ))}
              </View>

              <ErrorMessage message={formError} />

              <PrimaryButton
                title={editingId ? 'Salvar alterações' : 'Cadastrar função'}
                onPress={saveFunction}
                loading={saving}
              />
            </View>
          ) : null}

          {executingItem ? (
            <View style={styles.execCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardHeading}>
                  Executar: {executingItem.nome}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setExecutingItem(null);
                    setExecResult(null);
                    setExecError('');
                  }}
                >
                  <Text style={styles.cancelLink}>Fechar</Text>
                </Pressable>
              </View>

              <Text selectable style={styles.execFormula}>
                {executingItem.formula}
              </Text>
              {executingItem.descricao ? (
                <Text style={styles.hint}>{executingItem.descricao}</Text>
              ) : null}

              {Array.isArray(executingItem.parametros) &&
              executingItem.parametros.length ? (
                <View style={styles.execFields}>
                  {executingItem.parametros.map((param) => (
                    <FormInput
                      key={param.nome}
                      label={`${param.nome}${param.obrigatorio === false ? ' (opcional)' : ''}`}
                      placeholder={param.descricao || `Valor numérico de ${param.nome}`}
                      value={execInputs[param.nome] || ''}
                      onChangeText={(v) => {
                        setExecInputs((prev) => ({ ...prev, [param.nome]: v }));
                        setExecError('');
                        setExecResult(null);
                      }}
                      keyboardType={SIGNED_KEYBOARD}
                      editable={!executing}
                    />
                  ))}
                </View>
              ) : (
                <Text style={styles.hint}>
                  Esta fórmula não possui parâmetros de entrada.
                </Text>
              )}

              <ErrorMessage message={execError} />

              <PrimaryButton
                title="Calcular função"
                onPress={runExecution}
                loading={executing}
              />

              {execResult ? (
                <View style={styles.execResultBox}>
                  <Text style={styles.execResultTitle}>Resultado</Text>
                  <Text selectable style={styles.execResultValue}>
                    {String(
                      execResult.resultadoFormatado ?? execResult.resultado,
                    )}
                  </Text>
                  {execResult.substituicao ? (
                    <Text selectable style={styles.execSub}>
                      Substituição: {localizeDecimals(execResult.substituicao)}
                    </Text>
                  ) : null}
                  <Text style={styles.execUses}>
                    Usos registrados: {execResult.usos}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {!items.length ? (
            <EmptyState
              title="Nenhuma função criada"
              detail='Toque em "+ Nova função personalizada" para cadastrar sua primeira fórmula.'
            />
          ) : (
            <View style={styles.list}>
              {items.map((item) => {
                const catTheme = getCategoryTheme(item.categoria);
                const isRunning = executingItem?.id === item.id;
                return (
                  <View
                    key={item.id}
                    style={[
                      styles.itemCard,
                      isRunning && { borderColor: colors.primary, borderWidth: 1.5 },
                    ]}
                  >
                    <View style={styles.rowBetween}>
                      <Text style={styles.itemTitle}>{item.nome}</Text>
                      <View
                        style={[
                          styles.catBadge,
                          { backgroundColor: catTheme.soft },
                        ]}
                      >
                        <Text
                          style={[styles.catBadgeText, { color: catTheme.dark }]}
                        >
                          {item.categoria}
                        </Text>
                      </View>
                    </View>

                    {item.descricao ? (
                      <Text style={styles.itemDesc}>{item.descricao}</Text>
                    ) : null}

                    <Text selectable style={styles.formulaText}>
                      {item.formula}
                    </Text>

                    <Text style={styles.metaText}>
                      {(item.parametros || []).length} parâmetro(s) ·{' '}
                      {item.usos || 0} uso(s)
                    </Text>

                    <View style={styles.itemActions}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Executar ${item.nome}`}
                        onPress={() => openExecution(item)}
                        style={[styles.actionBtn, styles.execBtn]}
                      >
                        <Text style={styles.execBtnText}>Executar</Text>
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Editar ${item.nome}`}
                        onPress={() => startEdit(item)}
                        style={[styles.actionBtn, styles.editBtn]}
                      >
                        <Text style={styles.editBtnText}>Editar</Text>
                      </Pressable>

                      <FavoriteToggle
                        resourceId={item.id}
                        resourceType="custom-function"
                        nome={item.nome}
                        descricao={item.descricao || item.formula}
                        metadata={{
                          categoria: item.categoria,
                          formula: item.formula,
                        }}
                        theme={catTheme}
                        compact
                      />

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Excluir ${item.nome}`}
                        onPress={() => remove(item)}
                        style={[styles.actionBtn, styles.deleteBtn]}
                      >
                        <Text style={styles.deleteBtnText}>Excluir</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 20, flexGrow: 1, gap: 14 },
  header: { gap: 10 },
  title: { color: colors.text, fontSize: 25, fontWeight: '800' },
  subtitle: { color: colors.muted, lineHeight: 20 },
  formCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderTopWidth: 4,
    borderTopColor: colors.primary,
    padding: 16,
    gap: 12,
    ...shadow,
  },
  execCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderTopWidth: 4,
    borderTopColor: colors.chemistry,
    padding: 16,
    gap: 12,
    ...shadow,
  },
  cardHeading: { color: colors.text, fontSize: 17, fontWeight: '800', flex: 1 },
  cancelLink: { color: colors.primaryDark, fontWeight: '700', fontSize: 13 },
  hint: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  actionRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  flexBtn: { flex: 1, minWidth: 140 },
  validBox: {
    backgroundColor: colors.successSoft,
    borderRadius: 10,
    padding: 10,
  },
  validText: { color: colors.success, fontWeight: '700', fontSize: 13 },
  paramsSection: { gap: 10 },
  paramsTitle: { color: colors.text, fontSize: 14, fontWeight: '800' },
  addParamLink: { color: colors.primaryDark, fontWeight: '800', fontSize: 13 },
  paramCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
    gap: 8,
    backgroundColor: '#FAFAFF',
  },
  paramHeading: { color: colors.text, fontWeight: '700', fontSize: 13 },
  removeLink: { color: colors.danger, fontWeight: '700', fontSize: 13 },
  switchLabel: { color: colors.text, fontWeight: '600', fontSize: 14 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  execFormula: {
    color: colors.chemistry,
    fontSize: 16,
    fontWeight: '800',
    backgroundColor: colors.surfaceTint,
    padding: 10,
    borderRadius: 8,
  },
  execFields: { gap: 10 },
  execResultBox: {
    backgroundColor: colors.successSoft,
    borderRadius: 12,
    padding: 14,
    gap: 4,
  },
  execResultTitle: { color: colors.success, fontSize: 13, fontWeight: '800' },
  execResultValue: { color: colors.text, fontSize: 22, fontWeight: '800' },
  execSub: { color: colors.text, fontSize: 13, lineHeight: 19 },
  execUses: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  list: { gap: 12 },
  itemCard: {
    backgroundColor: colors.surface,
    padding: 14,
    borderRadius: 14,
    gap: 8,
    ...shadow,
  },
  itemTitle: { color: colors.text, fontWeight: '800', fontSize: 16, flex: 1 },
  catBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  catBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'capitalize',
  },
  itemDesc: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  formulaText: {
    color: colors.text,
    fontWeight: '700',
    backgroundColor: colors.surfaceMuted,
    padding: 8,
    borderRadius: 8,
  },
  metaText: { color: colors.muted, fontSize: 12 },
  itemActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  actionBtn: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  execBtn: { backgroundColor: colors.primarySoft },
  execBtnText: { color: colors.primaryDark, fontWeight: '800', fontSize: 12 },
  editBtn: { backgroundColor: '#F2F4F7' },
  editBtnText: { color: colors.text, fontWeight: '700', fontSize: 12 },
  deleteBtn: { backgroundColor: colors.dangerSoft },
  deleteBtnText: { color: colors.danger, fontWeight: '700', fontSize: 12 },
});
