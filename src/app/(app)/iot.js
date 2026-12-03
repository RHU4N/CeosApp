import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  AppState,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Screen } from "../../components/Screen";
import { useAuth } from "../../contexts/AuthContext";
import { useIoTNotifications } from "../../contexts/IoTNotificationContext";
import { iotService } from "../../services/iotService";
import { number, deviceStatus, measurementOrigin, requestError, connectionStatus, reconnectHint, sensorLabel } from '../../components/iot/presentation';
import { IoTPairDevice } from "../../components/iot/IoTPairDevice";
import {
  Button,
  Choice,
  Field,
  IoTIndicators,
  MeasurementCard,
  Panel,
  date,
  pending,
  statuses,
  styles,
  unit,
} from "../../components/iot/IoTComponents";
// Períodos do histórico em horas (0 = tudo).
const HISTORY_PERIODS = [[24, "Últimas 24 h"], [168, "7 dias"], [720, "30 dias"], [0, "Tudo"]];
// This key deduplicates requests; it is not an authentication credential.
const newKey = () =>
  globalThis.crypto?.randomUUID?.() ||
  "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === "x" ? r : (r & 3) | 8).toString(16);
  });
export default function IoTScreen() {
  const { user } = useAuth();
  const params = useLocalSearchParams();
  const notifications = useIoTNotifications();
  const [tab, setTab] = useState("dashboard");
  const [devices, setDevices] = useState([]);
  const [deviceId, setDeviceId] = useState("");
  const [latest, setLatest] = useState([]);
  const [series, setSeries] = useState([]);
  const [rows, setRows] = useState([]);
  const [requests, setRequests] = useState([]);
  const [requestPage, setRequestPage] = useState(1);
  const [requestPages, setRequestPages] = useState(1);
  const [filters, setFilters] = useState({
    sensorId: "",
    sensorTipo: "",
    startDate: "",
    endDate: "",
    period: 0,
    order: "desc",
    page: 1,
  });
  const [pagination, setPagination] = useState({
    page: 1,
    total: 0,
    totalPages: 0,
  });
  const [loaded, setLoaded] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [notificationPage, setNotificationPage] = useState(1);
  const [notes, setNotes] = useState([]);
  const [notificationPages, setNotificationPages] = useState(1);
  const inFlight = useRef(false);
  const key = useRef(null);
  const device = devices.find((d) => d.deviceId === deviceId);
  const loadDevices = useCallback(async () => {
    try {
      const list = await iotService.get("/iot/devices");
      setDevices(list);
      setDeviceId((old) => old || list[0]?.deviceId || "");
    } finally {
      setLoaded(true);
    }
  }, []);
  useEffect(() => {
    if (user)
      Promise.resolve()
        .then(loadDevices)
        .catch((e) => setError(e.message));
  }, [user, loadDevices]);
  const refresh = useCallback(async () => {
    if (!user) return;
    const notes = await iotService.get("/notifications", {
      page: notificationPage,
      limit: 25,
    });
    setNotes(notes.items);
    setNotificationPages(notes.pagination.totalPages);
    if (!deviceId) return;
    const { period: _period, ...apiFilters } = filters; // period é só da interface
    const q = { deviceId, limit: 25, ...apiFilters };
    const [history, values, recent, rr] = await Promise.all([
      iotService.measurements(q),
      iotService.get(`/iot/devices/${deviceId}/dashboard`),
      iotService.measurements({ ...q, page: 1, limit: 100, order: "desc" }),
      iotService.get("/iot/requests", {
        deviceId,
        page: requestPage,
        limit: 25,
      }),
    ]);
    setRows(history.data);
    setPagination(history.pagination);
    setLatest(values);
    setSeries(recent.data);
    setRequests(rr.items);
    setRequestPages(rr.pagination.totalPages);
  }, [user, notificationPage, deviceId, filters, requestPage]);
  useEffect(() => {
    let active = true,
      running = false;
    async function poll() {
      if (!active || running || AppState.currentState !== "active") return;
      running = true;
      try {
        await refresh();
      } catch (e) {
        if (active) setError(e.message);
      } finally {
        running = false;
      }
    }
    poll();
    const timer = setInterval(poll, 15000);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") poll();
    });
    return () => {
      active = false;
      clearInterval(timer);
      sub.remove();
    };
  }, [refresh]);
  useEffect(() => {
    if (params.tab) Promise.resolve().then(() => setTab(String(params.tab)));
  }, [params.tab]);
  useEffect(() => {
    if (!params.requestId || !user) return;
    iotService
      .get(`/iot/requests/${params.requestId}`)
      .then(async (r) => {
        setTab("requests");
        setDeviceId(r.deviceId);
        if (r.status === "COMPLETED")
          setResult(await iotService.get(`/iot/events/${r.resultEventId}`));
        else setMessage(statuses[r.status]);
      })
      .catch((e) => setError(e.message));
  }, [params.requestId, user]);
  async function manualRefresh() {
    setRefreshing(true);
    setError("");
    try {
      await loadDevices();
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setRefreshing(false);
    }
  }
  async function readOnce() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    if (!key.current) key.current = newKey();
    try {
      await iotService.post(
        `/iot/devices/${deviceId}/requests`,
        {},
        key.current,
      );
      key.current = null;
      setMessage("Leitura solicitada. Avisaremos quando estiver pronta.");
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  async function openEvent(eventId) {
    try {
      setResult(await iotService.get(`/iot/events/${eventId}`));
    } catch (e) {
      setError(e.message);
    }
  }
  function action(name, id = deviceId) {
    const questions = {
      revoke: "Desconectar este dispositivo? Ele deixa de enviar medições até ser associado de novo. O histórico é preservado.",
      unlink: "Remover este dispositivo da sua conta? As medições anteriores continuam no histórico.",
    };
    Alert.alert(
      "Confirmar alteração",
      questions[name],
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Confirmar",
          style: "destructive",
          onPress: async () => {
            try {
              await iotService.post(`/iot/devices/${id}/${name}`);
              if (name === "revoke") setMessage("Dispositivo desconectado. Para reconectar, ligue-o e digite o novo código em Adicionar.");
              if (name === "unlink") setMessage("Dispositivo removido. O histórico foi preservado.");
              await manualRefresh();
            } catch (e) {
              setError(e.message);
            }
          },
        },
      ],
    );
  }
  if (!user)
    return (
      <Screen>
        <Text>Entre na sua conta para consultar o Meu IoT.</Text>
      </Screen>
    );
  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.page}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={manualRefresh} />
        }
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.title, { fontSize: 30 }]}>Meu IoT</Text>
        <Text>Dispositivos e medições da sua conta.</Text>
        <Button onPress={manualRefresh}>Atualizar</Button>
        <View style={styles.row}>
          {[
            ["dashboard", "Painel"],
            ["devices", "Dispositivos"],
            ["add", "Adicionar"],
            ["history", "Histórico"],
            ["requests", "Solicitações"],
            ["notifications", `Notificações (${notifications.count})`],
          ].map(([id, label]) => (
            <Button key={id} onPress={() => setTab(id)} disabled={tab === id}>
              {label}
            </Button>
          ))}
        </View>
        {!!error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
        {!!message && <Text accessibilityLiveRegion="polite">{message}</Text>}
        {tab === "add" && (
          <IoTPairDevice
            onPaired={(value) => {
              setDeviceId(value.device.deviceId);
              setMessage(
                value.reconnected
                  ? "Dispositivo reconectado. O histórico foi mantido; as novas medições aparecem aqui em alguns segundos."
                  : "Dispositivo associado. As medições aparecem aqui em alguns segundos.",
              );
              setTab("dashboard");
              loadDevices().catch((e) => setError(e.message));
            }}
          />
        )}
        {loaded && !devices.length && !["add", "notifications"].includes(tab) && (
          <Panel>
            <Text style={styles.title} accessibilityRole="header">Nenhum dispositivo ainda</Text>
            <Text>
              Conecte uma estação meteorológica para ver temperatura, umidade e pressão aqui. Não tem
              equipamento? Use o simulador no navegador; leva cerca de 2 minutos.
            </Text>
            <Button onPress={() => setTab("add")}>Adicionar meu primeiro dispositivo</Button>
          </Panel>
        )}
        {tab === "devices" && (
          <>
            <Text style={styles.title}>Meus dispositivos IoT</Text>
            {devices.map((d) => (
              <Panel key={d.deviceId}>
                <Text style={styles.title}>{d.nome}</Text>
                {!!d.conexao && (
                  <Text accessibilityLabel={`Estado: ${connectionStatus(d.conexao)}`} style={{ fontWeight: "700" }}>
                    ● {connectionStatus(d.conexao)}
                  </Text>
                )}
                {!!d.descricao && <Text>{d.descricao}</Text>}
                <Text>
                  {d.modelo || d.tipoDispositivo || deviceStatus(d.status)} · {d.sensores.length} sensores
                </Text>
                <Text>Último contato: {date(d.ultimoContato)}</Text>
                {"ultimaMedicao" in d && (
                  <Text>Última medição: {d.ultimaMedicao ? date(d.ultimaMedicao) : "Nenhuma ainda"}</Text>
                )}
                {["REVOGADO", "DESCONECTADO"].includes(d.conexao) && (
                  <Text>{reconnectHint(d.conexao)}</Text>
                )}
                <Button
                  onPress={() => {
                    setDeviceId(d.deviceId);
                    setTab("dashboard");
                  }}
                >
                  Abrir painel
                </Button>
                {d.status === "ACTIVE" && (
                  <Button onPress={() => action("revoke", d.deviceId)}>Desconectar</Button>
                )}
                {!d.legacy && !d.historyOnly && (
                  <Button onPress={() => action("unlink", d.deviceId)}>Remover</Button>
                )}
              </Panel>
            ))}
          </>
        )}
        {devices.length > 1 && !["devices", "add", "notifications"].includes(tab) && (
          <Panel>
            <Text style={styles.title}>Selecionar dispositivo</Text>
            {devices.map((d) => (
              <Button
                key={d.deviceId}
                disabled={deviceId === d.deviceId}
                onPress={() => {
                  setDeviceId(d.deviceId);
                  setResult(null);
                  setFilters((f) => ({ ...f, page: 1, sensorId: "" }));
                  key.current = null;
                }}
              >
                {d.nome}
              </Button>
            ))}
          </Panel>
        )}
        {tab === "dashboard" && device && (
          <>
            <Panel>
              <Text style={styles.title}>{device.nome}</Text>
              {!!device.descricao && <Text>{device.descricao}</Text>}
              <Text style={{ fontWeight: "700" }}>
                ● {device.conexao ? connectionStatus(device.conexao) : deviceStatus(device.status)}
              </Text>
              <Text>Último contato: {date(device.ultimoContato)}</Text>
              {["REVOGADO", "DESCONECTADO", "AGUARDANDO_PAREAMENTO"].includes(device.conexao) && (
                <Text>{reconnectHint(device.conexao)}</Text>
              )}
              <Button
                onPress={readOnce}
                disabled={
                  busy ||
                  device.status !== "ACTIVE" ||
                  !device.capacidades.supportsOnDemand ||
                  requests.some((r) => pending.includes(r.status))
                }
              >
                {busy ? "Solicitando…" : "Solicitar leitura"}
              </Button>
              {device.historyOnly && <Text>Somente histórico. Este vínculo não permite novas leituras.</Text>}
              {!device.historyOnly && !device.capacidades.supportsOnDemand && (
                <Text>Aceita apenas envio espontâneo.</Text>
              )}
              {device.status !== 'LEGACY' && !device.historyOnly && (
                <>
                  <Button
                    onPress={() => {
                      setEditing(!editing);
                      setName(device.nome);
                      setDescription(device.descricao || "");
                    }}
                  >
                    Editar dispositivo
                  </Button>
                  <Button onPress={() => action("revoke")}>Desconectar</Button>
                  <Button onPress={() => action("unlink")}>Remover</Button>
                </>
              )}
              {editing && (
                <>
                  <Field
                    label="Nome"
                    value={name}
                    onChangeText={setName}
                    maxLength={80}
                  />
                  <Field
                    label="Descrição"
                    value={description}
                    onChangeText={setDescription}
                    maxLength={500}
                  />
                  <Button
                    onPress={async () => {
                      try {
                        await iotService.patch(`/iot/devices/${deviceId}`, {
                          nome: name,
                          descricao: description,
                        });
                        setEditing(false);
                        await loadDevices();
                      } catch (e) {
                        setError(e.message);
                      }
                    }}
                  >
                    Salvar
                  </Button>
                </>
              )}
            </Panel>
            {device.sensores.map((sensor) => (
              <View key={sensor.sensorId}>
                <MeasurementCard
                  sensor={sensor}
                  measurement={latest.find(
                    (m) => m.sensorId === sensor.sensorId,
                  )}
                />
                <IoTIndicators sensor={sensor} measurements={series} />
              </View>
            ))}
          </>
        )}
        {tab === "history" && (
          <>
            <Panel>
              <Text style={styles.title}>Filtros do histórico</Text>
              <Text style={styles.label}>Sensor</Text>
              <View accessibilityRole="radiogroup" style={styles.row}>
                {[{ sensorId: "", nome: "Todos" }, ...(device?.sensores || [])].map((s) => (
                  <Choice
                    key={s.sensorId || "todos"}
                    title={s.nome}
                    selected={filters.sensorId === s.sensorId}
                    onPress={() => setFilters({ ...filters, sensorId: s.sensorId, sensorTipo: "", page: 1 })}
                  />
                ))}
              </View>
              <Text style={styles.label}>Período</Text>
              <View accessibilityRole="radiogroup" style={styles.row}>
                {HISTORY_PERIODS.map(([hours, label]) => (
                  <Choice
                    key={label}
                    title={label}
                    selected={filters.period === hours}
                    onPress={() =>
                      setFilters({
                        ...filters,
                        period: hours,
                        startDate: hours ? new Date(Date.now() - hours * 3600000).toISOString() : "",
                        endDate: "",
                        page: 1,
                      })
                    }
                  />
                ))}
              </View>
              <Button
                onPress={() =>
                  setFilters({
                    ...filters,
                    order: filters.order === "desc" ? "asc" : "desc",
                    page: 1,
                  })
                }
              >
                {filters.order === "desc"
                  ? "Mais recentes primeiro"
                  : "Mais antigas primeiro"}
              </Button>
            </Panel>
            {!rows.length && <Text>Nenhuma medição neste filtro.</Text>}
            {rows.map((m) => (
              <Panel key={m.id}>
                <Text>{sensorLabel(device, m)}</Text>
                <Text style={styles.value}>
                  {number(m.valor)} {unit(m.unidade)}
                </Text>
                <Text>{date(m.timestamp)}</Text>
                <Text>
                  {m.metadata?.timestampOrigin === "collectedAt"
                    ? "Coleta no dispositivo"
                    : "Recebimento no servidor"}{" "}
                  · {measurementOrigin(m.metadata?.origin)}
                </Text>
                {m.metadata?.eventId && (
                  <Button onPress={() => openEvent(m.metadata.eventId)}>
                    Abrir leitura completa
                  </Button>
                )}
              </Panel>
            ))}
            <Text>
              Página {pagination.page} de {pagination.totalPages || 1} ·{" "}
              {pagination.total} medições
            </Text>
            <View style={styles.row}>
              <Button
                disabled={filters.page <= 1}
                onPress={() =>
                  setFilters({ ...filters, page: filters.page - 1 })
                }
              >
                Anterior
              </Button>
              <Button
                disabled={filters.page >= pagination.totalPages}
                onPress={() =>
                  setFilters({ ...filters, page: filters.page + 1 })
                }
              >
                Próxima
              </Button>
            </View>
          </>
        )}
        {tab === "requests" && (
          <>
            {!requests.length && <Text>Nenhuma solicitação.</Text>}
            {requests.map((r) => (
              <Panel key={r.requestId}>
                <Text style={styles.title}>{statuses[r.status]}</Text>
                <Text>
                  {date(r.createdAt)} · Prazo {date(r.expiresAt)}
                </Text>
                {r.errorCode && <Text>{requestError(r.errorCode)} Código: {r.errorCode}</Text>}
                {r.status === "COMPLETED" && (
                  <Button onPress={() => openEvent(r.resultEventId)}>
                    Ver resultado
                  </Button>
                )}
                {pending.includes(r.status) && (
                  <Button
                    onPress={async () => {
                      try {
                        await iotService.post(
                          `/iot/requests/${r.requestId}/cancel`,
                        );
                        await refresh();
                      } catch (e) {
                        setError(e.message);
                      }
                    }}
                  >
                    Cancelar
                  </Button>
                )}
              </Panel>
            ))}
            <View style={styles.row}>
              <Button
                disabled={requestPage <= 1}
                onPress={() => setRequestPage(requestPage - 1)}
              >
                Anterior
              </Button>
              <Text>{requestPage}</Text>
              <Button
                disabled={requestPage >= requestPages}
                onPress={() => setRequestPage(requestPage + 1)}
              >
                Próxima
              </Button>
            </View>
          </>
        )}
        {tab === "notifications" && (
          <>
            {!!notifications.error && (
              <Text style={styles.error}>{notifications.error}</Text>
            )}
            {!notes.length && <Text>Nenhuma notificação.</Text>}
            {notes.map((n) => (
              <Panel key={n.notificationId}>
                <Text style={styles.title}>
                  {n.title} {!n.readAt && "•"}
                </Text>
                <Text>{n.message}</Text>
                <Text>{date(n.createdAt)}</Text>
                <Button onPress={() => notifications.open(n)}>
                  Ver resultado / solicitação
                </Button>
                {!n.readAt && (
                  <Button
                    onPress={async () => {
                      try {
                        await notifications.markRead(n);
                        await refresh();
                      } catch (e) {
                        setError(e.message);
                      }
                    }}
                  >
                    Marcar como lida
                  </Button>
                )}
              </Panel>
            ))}
            <View style={styles.row}>
              <Button
                disabled={notificationPage <= 1}
                onPress={() => setNotificationPage(notificationPage - 1)}
              >
                Anterior
              </Button>
              <Text>{notificationPage}</Text>
              <Button
                disabled={notificationPage >= notificationPages}
                onPress={() => setNotificationPage(notificationPage + 1)}
              >
                Próxima
              </Button>
            </View>
          </>
        )}
        {result && (
          <Panel>
            <Text style={styles.title}>Resultado da leitura</Text>
            <Button onPress={() => setResult(null)}>Fechar resultado</Button>
            {result.map((m) => (
              <Text key={m._id || m.id}>
                {m.sensorId}: {number(m.valor)} {unit(m.unidade)} · {date(m.timestamp)}
              </Text>
            ))}
          </Panel>
        )}
      </ScrollView>
    </Screen>
  );
}
