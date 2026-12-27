import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import {
  date,
  deviceStatus,
  measurementOrigin,
  number,
  requestError,
  sensorType,
  statuses,
  unit,
} from '../../components/iot/presentation';
import { getCalculatorByKey } from '../../constants/calculatorCatalog';
import { colors, getAreaTheme, shadow } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import {
  groupMeasurementsByEvent,
  pairDewPointFromEvent,
  validateDewPointInputs,
} from '../../domain/iot/dewPointPairing';
import { useTTS } from '../../hooks/useTTS';
import { iotService } from '../../services/iotService';
import { mathService } from '../../services/mathService';
import { userDataService } from '../../services/userDataService';
import { formatResult } from '../../domain/formatResult';

const MANUAL_GUIDE = {
  formula: 'γ = ln(UR/100) + (a·T)/(b+T); Td = (b·γ)/(a−γ)   (a=17.62, b=243.12)',
  explanation:
    'Válido para temperatura entre -45 °C e 60 °C e umidade relativa entre 0% (exclusivo) e 100%.',
  result: 'T = 24 °C, UR = 40%  ⇒  Td = 9,56 °C',
};

const SIGNED_KEYBOARD = Platform.select({
  ios: 'numbers-and-punctuation',
  default: 'default',
});

const PENDING_STATUSES = ['QUEUED', 'WAITING_FOR_DEVICE', 'MEASURING', 'PROCESSING'];
const POLL_INTERVAL_MS = 2000;
const MAX_POLL_ATTEMPTS = 90;

const newUuid = () =>
  globalThis.crypto?.randomUUID?.() ||
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 3) | 8).toString(16);
  });

function isDht22Sensor(sensor) {
  const id = String(sensor?.sensorId || '').toLowerCase();
  const nome = String(sensor?.nome || '').toLowerCase();
  return id.includes('dht22') || nome.includes('dht22');
}

export default function PontoDeOrvalhoScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { speak } = useTTS();
  const theme = getAreaTheme('fisica');
  const catalogItem = getCalculatorByKey('ponto-de-orvalho');

  const [mode, setMode] = useState('manual');
  const [temperaturaInput, setTemperaturaInput] = useState('');
  const [umidadeInput, setUmidadeInput] = useState('');

  const [devices, setDevices] = useState([]);
  const [deviceId, setDeviceId] = useState('');
  const [loadingDevices, setLoadingDevices] = useState(false);
  const [loadingMeasurements, setLoadingMeasurements] = useState(false);
  const [eventGroups, setEventGroups] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [activePairing, setActivePairing] = useState(null);

  const [requestStatus, setRequestStatus] = useState('');
  const [pollingReadOnce, setPollingReadOnce] = useState(false);
  const [iotError, setIotError] = useState('');

  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [calculating, setCalculating] = useState(false);

  const mountedRef = useRef(true);
  const pollRunIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      pollRunIdRef.current += 1;
    };
  }, []);

  const selectedDevice = useMemo(
    () => devices.find((d) => d.deviceId === deviceId) || null,
    [devices, deviceId],
  );

  const runMathDewPoint = useCallback(
    async ({ temperatura, umidadeRelativa, origem, deviceLabel, eventId }) => {
      setError('');
      setCalculating(true);
      try {
        const response = await mathService.calculateDewPoint({
          temperatura,
          umidadeRelativa,
          origem,
        });
        if (!mountedRef.current) return;
        setResult(response);
        speak('Ponto de orvalho calculado.');

        if (user) {
          try {
            const parts = [`T=${temperatura}°C`, `UR=${umidadeRelativa}%`, `origem=${origem}`];
            if (deviceLabel) parts.push(`device=${deviceLabel}`);
            if (eventId) parts.push(`eventId=${eventId}`);
            await userDataService.saveHistory({
              tipo: 'Fisica:Termologia:PontoDeOrvalho',
              valores: parts.join(', '),
              resultado: formatResult(response?.resultado ?? response),
            });
          } catch (historyError) {
            if (mountedRef.current) {
              setError(
                historyError.message ||
                  'Ponto de orvalho calculado, mas não foi possível salvar no histórico.',
              );
            }
          }
        }
      } catch (nextError) {
        if (mountedRef.current) {
          setError(nextError.message || 'Não foi possível calcular o ponto de orvalho.');
        }
        speak('Não foi possível calcular.');
      } finally {
        if (mountedRef.current) setCalculating(false);
      }
    },
    [speak, user],
  );

  const loadDevices = useCallback(async () => {
    /* istanbul ignore if -- só é chamada com sessão ativa */
    if (!user) return;
    setLoadingDevices(true);
    setIotError('');
    try {
      const list = await iotService.get('/iot/devices');
      if (!mountedRef.current) return;
      const items = Array.isArray(list) ? list : [];
      setDevices(items);
      setDeviceId((prev) => {
        if (prev && items.some((d) => d.deviceId === prev)) return prev;
        return items[0]?.deviceId || '';
      });
    } catch (nextError) {
      if (mountedRef.current) {
        setIotError(nextError.message || 'Não foi possível carregar seus dispositivos IoT.');
      }
    } finally {
      if (mountedRef.current) setLoadingDevices(false);
    }
  }, [user]);

  const loadMeasurements = useCallback(
    async (targetDeviceId) => {
      /* istanbul ignore if -- só é chamada com sessão e dispositivo selecionado */
      if (!user || !targetDeviceId) {
        setEventGroups([]);
        setSelectedEventId('');
        setActivePairing(null);
        return;
      }
      setLoadingMeasurements(true);
      setIotError('');
      try {
        const response = await iotService.measurements({
          deviceId: targetDeviceId,
          limit: 100,
          order: 'desc',
        });
        if (!mountedRef.current) return;
        const rows = Array.isArray(response?.data) ? response.data : [];
        const groups = groupMeasurementsByEvent(rows, targetDeviceId);
        setEventGroups(groups);

        const firstValid = groups.find((g) => g.pairing.valid) || groups[0] || null;
        setSelectedEventId(firstValid?.eventId || '');
        setActivePairing(firstValid?.pairing || null);
      } catch (nextError) {
        if (mountedRef.current) {
          setIotError(nextError.message || 'Não foi possível carregar as medições do dispositivo.');
        }
      } finally {
        if (mountedRef.current) setLoadingMeasurements(false);
      }
    },
    [user],
  );

  useEffect(() => {
    if (mode === 'iot' && user) {
      Promise.resolve().then(() => {
        /* istanbul ignore else -- proteção contra saída antes da microtarefa */
        if (mountedRef.current) loadDevices();
      });
    }
  }, [mode, user, loadDevices]);

  useEffect(() => {
    if (mode === 'iot' && user && deviceId) {
      Promise.resolve().then(() => {
        /* istanbul ignore else -- proteção contra saída antes da microtarefa */
        if (mountedRef.current) loadMeasurements(deviceId);
      });
    }
  }, [mode, user, deviceId, loadMeasurements]);

  async function submitManual() {
    setError('');
    setResult(null);

    const t = parseNumericInput(temperaturaInput);
    const ur = parseNumericInput(umidadeInput);
    const validation = validateDewPointInputs(t, ur);
    if (!validation.valid) {
      setError(validation.error);
      return;
    }

    await runMathDewPoint({
      temperatura: validation.temperatura,
      umidadeRelativa: validation.umidadeRelativa,
      origem: 'manual',
    });
  }

  function selectEventGroup(group) {
    setSelectedEventId(group.eventId);
    setActivePairing(group.pairing);
    setIotError('');
    setError('');
    setResult(null);
  }

  async function submitIoTPairing(pairingToRun) {
    setError('');
    /* istanbul ignore if -- o botão só existe com leitura selecionada */
    if (!pairingToRun) {
      setError('Selecione um evento de medição válido.');
      return;
    }
    /* istanbul ignore if -- o botão só existe para leitura válida */
    if (!pairingToRun.valid) {
      setError(
        pairingToRun.error ||
          'Leitura incompleta ou fora do domínio. Solicite nova leitura ou use o Modo Manual.',
      );
      return;
    }

    await runMathDewPoint({
      temperatura: pairingToRun.temperatura,
      umidadeRelativa: pairingToRun.umidadeRelativa,
      origem: 'iot',
      deviceLabel: selectedDevice?.nome || pairingToRun.deviceId,
      eventId: pairingToRun.eventId,
    });
  }

  async function requestReadOnce() {
    /* istanbul ignore if -- o botão fica desabilitado nesses estados */
    if (!deviceId || pollingReadOnce) return;
    const runId = ++pollRunIdRef.current;
    setPollingReadOnce(true);
    setIotError('');
    setError('');
    setResult(null);
    setRequestStatus('Enviando solicitação...');

    try {
      const created = await iotService.post(
        `/iot/devices/${deviceId}/requests`,
        {},
        newUuid(),
      );
      if (!mountedRef.current || pollRunIdRef.current !== runId) return;

      const requestId = created?.requestId;
      if (!requestId) {
        throw new Error('A API não retornou o identificador da solicitação.');
      }

      let latestRequest = created;
      let attempts = 0;

      while (
        PENDING_STATUSES.includes(latestRequest?.status) &&
        attempts < MAX_POLL_ATTEMPTS
      ) {
        /* istanbul ignore next -- todo estado pendente tem rótulo em statuses */
        setRequestStatus(
          statuses[latestRequest.status] || latestRequest.status || 'Aguardando...',
        );
        await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
        if (!mountedRef.current || pollRunIdRef.current !== runId) return;
        latestRequest = await iotService.get(`/iot/requests/${requestId}`);
        attempts += 1;
      }

      if (!mountedRef.current || pollRunIdRef.current !== runId) return;

      if (latestRequest?.status !== 'COMPLETED') {
        if (PENDING_STATUSES.includes(latestRequest?.status)) {
          throw new Error(
            'A leitura ainda não foi concluída dentro do tempo de espera. Tente novamente ou use o Modo Manual.',
          );
        }
        const reasonMessage = latestRequest?.errorCode
          ? requestError(latestRequest.errorCode)
          : statuses[latestRequest?.status] || 'A solicitação não foi concluída.';
        throw new Error(reasonMessage);
      }

      if (!latestRequest.resultEventId) {
        throw new Error('A leitura foi concluída sem evento associado.');
      }

      setRequestStatus('Carregando medições do evento...');
      const eventMeasurements = await iotService.get(
        `/iot/events/${latestRequest.resultEventId}`,
      );
      if (!mountedRef.current || pollRunIdRef.current !== runId) return;

      const paired = pairDewPointFromEvent(
        Array.isArray(eventMeasurements) ? eventMeasurements : [],
        deviceId,
        { eventId: latestRequest.resultEventId },
      );

      setSelectedEventId(latestRequest.resultEventId);
      setActivePairing(paired);
      await loadMeasurements(deviceId);
      if (!mountedRef.current || pollRunIdRef.current !== runId) return;

      if (!paired.valid) {
        setIotError(paired.error);
        return;
      }

      setRequestStatus('Leitura recebida! Calculando...');
      await runMathDewPoint({
        temperatura: paired.temperatura,
        umidadeRelativa: paired.umidadeRelativa,
        origem: 'iot',
        deviceLabel: selectedDevice?.nome || deviceId,
        eventId: paired.eventId,
      });
    } catch (nextError) {
      if (mountedRef.current && pollRunIdRef.current === runId) {
        setIotError(
          nextError.message ||
            'Não foi possível obter a leitura do dispositivo IoT.',
        );
      }
    } finally {
      if (mountedRef.current && pollRunIdRef.current === runId) {
        setPollingReadOnce(false);
        setRequestStatus('');
      }
    }
  }

  function useManualExample() {
    setTemperaturaInput('24');
    setUmidadeInput('40');
    setError('');
    setResult(null);
  }

  const canReadOnce = Boolean(
    selectedDevice &&
      selectedDevice.status === 'ACTIVE' &&
      !selectedDevice.historyOnly &&
      selectedDevice.capacidades?.supportsOnDemand,
  );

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
              onPress={() => router.replace('/(app)/calculators?area=fisica')}
              style={styles.link}
            >
              Física
            </Text>
            <Text style={styles.separator}>›</Text>
            <Text
              onPress={() => router.replace('/(app)/calculators?area=fisica')}
              style={styles.link}
            >
              Termologia
            </Text>
            <Text style={styles.separator}>›</Text>
            <Text style={styles.current}>Ponto de Orvalho</Text>
          </View>

          <Text style={[styles.title, { color: theme.color }]}>
            Ponto de Orvalho
          </Text>
          <Text style={styles.subtitle}>
            Termologia via equação de Magnus-Tetens com entrada manual ou
            medições IoT.
          </Text>

          <FavoriteToggle
            resourceId={
              catalogItem?.resourceId ||
              'calc:fisica:termologia:ponto-de-orvalho'
            }
            resourceType="calculation"
            nome="Ponto de Orvalho"
            descricao={catalogItem?.detail}
            metadata={{
              route: '/calculator/ponto-de-orvalho',
              area: 'fisica',
              subarea: 'Termologia',
            }}
            theme={theme}
          />

          <View style={[styles.card, { borderTopColor: theme.color }]}>
            <ChoiceChips
              label="Modo de entrada"
              value={mode}
              options={[
                { value: 'manual', label: 'Modo Manual' },
                { value: 'iot', label: 'Modo IoT' },
              ]}
              onChange={(nextMode) => {
                pollRunIdRef.current += 1;
                setPollingReadOnce(false);
                setRequestStatus('');
                setMode(nextMode);
                setError('');
                setIotError('');
                setResult(null);
              }}
              disabled={calculating}
              color={theme.color}
            />

            {mode === 'manual' ? (
              <View style={styles.section}>
                <FormInput
                  label="Temperatura (°C)"
                  placeholder="Ex.: 24 (entre -45 e 60)"
                  value={temperaturaInput}
                  onChangeText={(v) => {
                    setTemperaturaInput(v);
                    setError('');
                    setResult(null);
                  }}
                  keyboardType={SIGNED_KEYBOARD}
                  editable={!calculating}
                />
                <FormInput
                  label="Umidade relativa (%)"
                  placeholder="Ex.: 40 (maior que 0 até 100)"
                  value={umidadeInput}
                  onChangeText={(v) => {
                    setUmidadeInput(v);
                    setError('');
                    setResult(null);
                  }}
                  keyboardType="decimal-pad"
                  editable={!calculating}
                />

                <CalculationGuide
                  guide={MANUAL_GUIDE}
                  onUseExample={useManualExample}
                  disabled={calculating}
                  theme={theme}
                />

                <ErrorMessage message={error} />

                <PrimaryButton
                  title="Calcular Ponto de Orvalho"
                  onPress={submitManual}
                  loading={calculating}
                  color={theme.color}
                  darkColor={theme.dark}
                />
                <PrimaryButton
                  title="Limpar campos"
                  variant="outline"
                  onPress={() => {
                    setTemperaturaInput('');
                    setUmidadeInput('');
                    setError('');
                    setResult(null);
                  }}
                  disabled={calculating}
                  color={theme.color}
                />
              </View>
            ) : !user ? (
              <View style={styles.authPrompt}>
                <Text style={styles.authTitle}>
                  Entre para usar seus dispositivos IoT
                </Text>
                <Text style={styles.authDetail}>
                  O Modo IoT consulta os sensores da sua conta e solicita novas
                  leituras em tempo real. Sem login, você pode calcular
                  normalmente no Modo Manual.
                </Text>
                <PrimaryButton
                  title="Entrar na conta"
                  onPress={() => router.push('/login')}
                  color={theme.color}
                  darkColor={theme.dark}
                />
                <PrimaryButton
                  title="Usar Modo Manual"
                  variant="outline"
                  onPress={() => setMode('manual')}
                  color={theme.color}
                />
              </View>
            ) : (
              <View style={styles.section}>
                <View style={styles.rowBetween}>
                  <Text style={styles.sectionLabel}>Dispositivos IoT</Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={loadDevices}
                    disabled={loadingDevices || pollingReadOnce}
                  >
                    <Text style={[styles.refreshText, { color: theme.dark }]}>
                      {loadingDevices ? 'Atualizando...' : 'Atualizar'}
                    </Text>
                  </Pressable>
                </View>

                {loadingDevices && !devices.length ? (
                  <ActivityIndicator color={theme.color} />
                ) : !devices.length ? (
                  <View style={styles.infoBox}>
                    <Text style={styles.infoText}>
                      Nenhum dispositivo IoT vinculado a esta conta. Cadastre um
                      dispositivo na aba IoT ou use o Modo Manual.
                    </Text>
                    <PrimaryButton
                      title="Ir para Modo Manual"
                      variant="outline"
                      onPress={() => setMode('manual')}
                      color={theme.color}
                    />
                  </View>
                ) : (
                  <>
                    <View style={styles.chipWrap}>
                      {devices.map((d) => {
                        const selected = d.deviceId === deviceId;
                        return (
                          <Pressable
                            key={d.deviceId}
                            accessibilityRole="radio"
                            accessibilityState={{ selected }}
                            onPress={() => {
                              pollRunIdRef.current += 1;
                              setPollingReadOnce(false);
                              setRequestStatus('');
                              setDeviceId(d.deviceId);
                              setResult(null);
                              setError('');
                              setIotError('');
                            }}
                            style={[
                              styles.deviceChip,
                              selected && {
                                backgroundColor: theme.color,
                                borderColor: theme.color,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.deviceChipText,
                                selected && styles.selectedText,
                              ]}
                            >
                              {d.nome}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>

                    {selectedDevice ? (
                      <View style={styles.deviceMeta}>
                        <Text style={styles.metaTitle}>
                          {selectedDevice.nome} ({selectedDevice.deviceId})
                        </Text>
                        <Text style={styles.metaSub}>
                          Estado: {deviceStatus(selectedDevice.status)} · Último
                          contato: {date(selectedDevice.ultimoContato)}
                        </Text>
                        <Text style={styles.sectionLabel}>
                          Sensores disponíveis
                        </Text>
                        <View style={styles.sensorList}>
                          {(selectedDevice.sensores || []).map((sensor) => {
                            const dht22 = isDht22Sensor(sensor);
                            return (
                              <View
                                key={sensor.sensorId}
                                style={[
                                  styles.sensorBadge,
                                  dht22 && {
                                    backgroundColor: theme.soft,
                                    borderColor: theme.color,
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.sensorBadgeText,
                                    dht22 && { color: theme.dark },
                                  ]}
                                >
                                  {sensor.sensorId} · {sensorType(sensor.tipo)} (
                                  {unit(sensor.unidade)})
                                  {dht22 ? ' · DHT22 preferencial' : ''}
                                </Text>
                              </View>
                            );
                          })}
                        </View>

                        <PrimaryButton
                          title={
                            pollingReadOnce
                              ? /* istanbul ignore next -- há sempre um estado durante a consulta */
                                requestStatus || 'Aguardando leitura...'
                              : 'Solicitar nova leitura (READ_ONCE)'
                          }
                          onPress={requestReadOnce}
                          loading={pollingReadOnce}
                          disabled={!canReadOnce || calculating}
                          color={theme.color}
                          darkColor={theme.dark}
                        />
                        {!canReadOnce ? (
                          <Text style={styles.hintText}>
                            Este dispositivo não aceita leitura remota sob
                            demanda no momento; utilize medições recebidas abaixo
                            ou o Modo Manual.
                          </Text>
                        ) : null}
                      </View>
                    ) : null}

                    <View style={styles.rowBetween}>
                      <Text style={styles.sectionLabel}>
                        Eventos recentes do dispositivo
                      </Text>
                      {loadingMeasurements ? (
                        <ActivityIndicator size="small" color={theme.color} />
                      ) : null}
                    </View>

                    {!loadingMeasurements && !eventGroups.length ? (
                      <Text style={styles.hintText}>
                        Nenhuma leitura agrupada por evento foi encontrada para
                        este dispositivo.
                      </Text>
                    ) : null}

                    <View style={styles.eventList}>
                      {eventGroups.slice(0, 8).map((group) => {
                        const isSelected = group.eventId === selectedEventId;
                        const { pairing } = group;
                        return (
                          <Pressable
                            key={group.eventId}
                            accessibilityRole="button"
                            accessibilityState={{ selected: isSelected }}
                            onPress={() => selectEventGroup(group)}
                            style={[
                              styles.eventItem,
                              isSelected && {
                                borderColor: theme.color,
                                backgroundColor: theme.soft,
                              },
                            ]}
                          >
                            <View style={styles.rowBetween}>
                              <Text style={styles.eventDate}>
                                {date(group.timestamp)}
                              </Text>
                              <View
                                style={[
                                  styles.statusPill,
                                  !pairing.valid
                                    ? styles.invalidPill
                                    : pairing.stale
                                      ? styles.stalePill
                                      : styles.freshPill,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.statusPillText,
                                    !pairing.valid
                                      ? styles.invalidText
                                      : pairing.stale
                                        ? styles.staleText
                                        : styles.freshText,
                                  ]}
                                >
                                  {!pairing.valid
                                    ? 'Incompleto / inválido'
                                    : pairing.stale
                                      ? 'Antigo (> 15 min)'
                                      : 'Recente'}
                                </Text>
                              </View>
                            </View>
                            <Text style={styles.eventMeta}>
                              {measurementOrigin(group.origin)} · Evento{' '}
                              {group.eventId.slice(0, 8)}…
                            </Text>
                            {pairing.valid ? (
                              <Text style={styles.eventValues}>
                                T = {number(pairing.temperatura)} °C · UR ={' '}
                                {number(pairing.umidadeRelativa)} % (
                                {pairing.sensors.join(' + ')})
                              </Text>
                            ) : (
                              <Text style={styles.invalidDetail}>
                                {pairing.error}
                              </Text>
                            )}
                          </Pressable>
                        );
                      })}
                    </View>

                    {activePairing ? (
                      <View
                        style={[
                          styles.pairingCard,
                          {
                            borderColor: activePairing.valid
                              ? theme.color
                              : colors.danger,
                          },
                        ]}
                      >
                        <Text style={styles.pairingTitle}>
                          Leitura selecionada
                        </Text>
                        <Text style={styles.metaSub}>
                          Dispositivo: {selectedDevice?.nome || activePairing.deviceId}
                        </Text>
                        <Text style={styles.metaSub}>
                          Horário: {date(activePairing.timestamp)}
                        </Text>
                        <Text style={styles.metaSub}>
                          Sensores:{' '}
                          {activePairing.sensors.length
                            ? activePairing.sensors.join(', ')
                            : 'Não identificados'}
                          {activePairing.preferredDht22 ? ' (DHT22)' : ''}
                        </Text>

                        {activePairing.stale ? (
                          <View style={styles.warningBadge}>
                            <Text style={styles.warningBadgeText}>
                              ⚠ Medição antiga (&gt; 15 min). Considere solicitar
                              nova leitura.
                            </Text>
                          </View>
                        ) : null}

                        {activePairing.valid ? (
                          <>
                            <Text style={styles.pairingReadings}>
                              Temperatura: {number(activePairing.temperatura)} °C
                              {'  '}|{'  '}Umidade:{' '}
                              {number(activePairing.umidadeRelativa)} %
                            </Text>
                            <PrimaryButton
                              title="Calcular com esta leitura IoT"
                              onPress={() => submitIoTPairing(activePairing)}
                              loading={calculating}
                              disabled={pollingReadOnce}
                              color={theme.color}
                              darkColor={theme.dark}
                            />
                          </>
                        ) : (
                          <View style={styles.blockedBox}>
                            <Text style={styles.blockedText}>
                              Cálculo bloqueado: {activePairing.error}
                            </Text>
                          </View>
                        )}
                      </View>
                    ) : null}

                    <ErrorMessage message={iotError || error} />

                    {iotError ? (
                      <View style={styles.recoveryRow}>
                        <PrimaryButton
                          title="Tentar novamente"
                          variant="outline"
                          onPress={() => {
                            if (canReadOnce) requestReadOnce();
                            else loadMeasurements(deviceId);
                          }}
                          disabled={pollingReadOnce}
                          color={theme.color}
                          style={styles.flexButton}
                        />
                        <PrimaryButton
                          title="Ir para Modo Manual"
                          variant="outline"
                          onPress={() => setMode('manual')}
                          color={theme.color}
                          style={styles.flexButton}
                        />
                      </View>
                    ) : null}
                  </>
                )}
              </View>
            )}
          </View>

          <MathApiResultCard
            result={result}
            theme={theme}
            badge={
              result
                ? {
                    label:
                      result.origem === 'iot'
                        ? 'Origem: Sensor IoT'
                        : 'Origem: Manual',
                    bg: theme.soft,
                    color: theme.dark,
                  }
                : null
            }
          >
            {result ? (
              <View style={styles.extraPanel}>
                <Text style={styles.extraTitle}>Resumo psicrométrico</Text>
                <Text style={styles.detailLine}>
                  Temperatura do ar (T): {formatResult(result.temperatura)} °C
                </Text>
                <Text style={styles.detailLine}>
                  Umidade relativa (UR): {formatResult(result.umidadeRelativa)} %
                </Text>
                <Text style={styles.detailLine}>
                  Ponto de orvalho (Td): {formatResult(result.pontoOrvalho)} °C (preciso:{' '}
                  {formatResult(result.pontoOrvalhoPreciso)} °C)
                </Text>
                <Text style={styles.detailLine}>
                  Depressão (T − Td): {formatResult(result.diferencaOrvalho)} °C
                </Text>
                {result.constantes ? (
                  <Text style={styles.detailMuted}>
                    Constantes de Magnus: a = {formatResult(result.constantes.a)}, b ={' '}
                    {formatResult(result.constantes.b)}
                  </Text>
                ) : null}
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
  link: { color: colors.physics, fontSize: 13, fontWeight: '700' },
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
  section: { gap: 12 },
  authPrompt: {
    gap: 10,
    backgroundColor: '#F5FBF8',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  authTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  authDetail: { color: colors.muted, lineHeight: 20 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionLabel: { color: colors.text, fontSize: 14, fontWeight: '800' },
  refreshText: { fontSize: 13, fontWeight: '800' },
  infoBox: { gap: 10 },
  infoText: { color: colors.muted, lineHeight: 20 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  deviceChip: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  deviceChipText: { color: colors.text, fontWeight: '700', fontSize: 13 },
  selectedText: { color: colors.white },
  deviceMeta: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
    gap: 8,
    backgroundColor: '#FAFCFB',
  },
  metaTitle: { color: colors.text, fontWeight: '800', fontSize: 15 },
  metaSub: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  sensorList: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  sensorBadge: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: colors.surface,
  },
  sensorBadgeText: { color: colors.text, fontSize: 12, fontWeight: '600' },
  hintText: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  eventList: { gap: 8 },
  eventItem: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
    gap: 4,
    backgroundColor: colors.surface,
  },
  eventDate: { color: colors.text, fontWeight: '700', fontSize: 13 },
  eventMeta: { color: colors.muted, fontSize: 12 },
  eventValues: { color: colors.text, fontWeight: '700', fontSize: 13 },
  invalidDetail: { color: colors.danger, fontSize: 12, fontWeight: '600' },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  freshPill: { backgroundColor: colors.successSoft },
  stalePill: { backgroundColor: colors.warningSoft },
  invalidPill: { backgroundColor: colors.dangerSoft },
  statusPillText: { fontSize: 11, fontWeight: '800' },
  freshText: { color: colors.success },
  staleText: { color: colors.mathDark },
  invalidText: { color: colors.danger },
  pairingCard: {
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 12,
    gap: 8,
    backgroundColor: colors.surface,
  },
  pairingTitle: { color: colors.text, fontWeight: '800', fontSize: 15 },
  pairingReadings: { color: colors.text, fontWeight: '800', fontSize: 15 },
  warningBadge: {
    backgroundColor: colors.warningSoft,
    borderRadius: 8,
    padding: 10,
  },
  warningBadgeText: { color: colors.mathDark, fontSize: 13, fontWeight: '700' },
  blockedBox: {
    backgroundColor: colors.dangerSoft,
    borderRadius: 8,
    padding: 10,
  },
  blockedText: { color: colors.danger, fontSize: 13, fontWeight: '700' },
  recoveryRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  flexButton: { flex: 1, minWidth: 140 },
  extraPanel: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 6,
    ...shadow,
  },
  extraTitle: { color: colors.text, fontSize: 14, fontWeight: '800' },
  detailLine: { color: colors.text, fontSize: 14, lineHeight: 20 },
  detailMuted: { color: colors.muted, fontSize: 12, marginTop: 2 },
});
