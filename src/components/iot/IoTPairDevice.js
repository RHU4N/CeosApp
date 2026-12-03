import { useState } from "react";
import { Linking, Text, View } from "react-native";
import { iotService } from "../../services/iotService";
import { Button, Choice, Field, Panel, styles } from "./IoTComponents";
import {
  PHYSICAL_DEVICE_GUIDE_URL,
  WOKWI_SIMULATOR_URL,
  formatPairingCode,
  isPairingCodeComplete,
  pairingSelection,
  sensorType,
  unit,
} from "./presentation";

// Mesmo fluxo do Web: 1. ligar o dispositivo (simulador ou ESP32), 2. digitar o código,
// 3. confirmar. Nenhum token é exibido; a credencial vai direto da API para o dispositivo.
// Um equipamento que reiniciou é reconhecido e a reconexão já vem escolhida.
const SOURCES = [
  { value: "simulator", title: "Usar o simulador", detail: "Estação meteorológica pronta no Wokwi. Não precisa de equipamento." },
  { value: "physical", title: "Tenho um dispositivo", detail: "ESP32 com o programa do CEOS já instalado." },
];

function SourceSteps({ source }) {
  if (source === "simulator")
    return (
      <View style={{ gap: 6 }}>
        <Button onPress={() => Linking.openURL(WOKWI_SIMULATOR_URL)}>Abrir a estação no Wokwi</Button>
        <Text>1. No Wokwi, toque no botão ▶ verde para iniciar a simulação.</Text>
        <Text>2. Em cerca de 30 segundos aparece ASSOCIAR ESTE DISPOSITIVO e um código.</Text>
        <Text>3. Volte para o CEOS e digite esse código abaixo.</Text>
      </View>
    );
  if (source === "physical")
    return (
      <View style={{ gap: 6 }}>
        <Text>1. Ligue o ESP32 e aguarde cerca de 30 segundos.</Text>
        <Text>2. O código de associação aparece no monitor serial (ou na tela do aparelho).</Text>
        <Text>3. Digite esse código abaixo.</Text>
        <Text>O aparelho precisa estar com o programa do CEOS e com a rede Wi-Fi configurada.</Text>
        <Button onPress={() => Linking.openURL(PHYSICAL_DEVICE_GUIDE_URL)}>Como preparar um ESP32</Button>
      </View>
    );
  return null;
}

export function IoTPairDevice({ onPaired }) {
  const [source, setSource] = useState("");
  const [code, setCode] = useState("");
  const [preview, setPreview] = useState(null);
  const [nome, setNome] = useState("");
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function lookup() {
    if (busy || !isPairingCodeComplete(code)) return;
    setBusy(true);
    setError("");
    try {
      const data = await iotService.post("/iot/claims/lookup", { code });
      const initial = pairingSelection(data);
      setPreview(data);
      setTarget(initial.target);
      setNome(initial.nome);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (busy || !nome.trim()) return;
    setBusy(true);
    setError("");
    try {
      const data = await iotService.post("/iot/claims/confirm", {
        code,
        nome,
        ...(target && { deviceId: target }),
      });
      setPreview(null);
      setCode("");
      onPaired(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (!preview)
    return (
      <Panel>
        <Text style={styles.title} accessibilityRole="header">Adicionar dispositivo</Text>
        <Text style={styles.label}>1. Ligue o dispositivo</Text>
        <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
          {SOURCES.map((option) => (
            <Choice
              key={option.value}
              title={option.title}
              detail={option.detail}
              selected={source === option.value}
              onPress={() => setSource(option.value)}
            />
          ))}
        </View>
        <SourceSteps source={source} />
        <Text style={styles.label}>2. Digite o código</Text>
        <Field
          label="Código exibido no dispositivo"
          value={code}
          onChangeText={(v) => setCode(formatPairingCode(v))}
          placeholder="XXXX-XXXX"
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          maxLength={9}
          returnKeyType="go"
          onSubmitEditing={lookup}
          style={[styles.input, { fontSize: 24, letterSpacing: 4 }]}
        />
        <Text>8 letras e números; o hífen entra sozinho. O código vale 10 minutos; se expirar, o dispositivo mostra outro.</Text>
        {!!error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
        <Button onPress={lookup} disabled={busy || !isPairingCodeComplete(code)}>
          {busy ? "Verificando…" : "Continuar"}
        </Button>
      </Panel>
    );

  const { recognized } = pairingSelection(preview);
  const reconnecting = preview.reconnectable?.find((d) => d.deviceId === target);
  return (
    <Panel>
      <Text style={styles.title} accessibilityRole="header">
        {recognized ? "Dispositivo reconhecido" : "Confirmar dispositivo"}
      </Text>
      {recognized ? (
        <Text style={styles.message}>
          Este equipamento já está na sua conta como “{recognized.nome}”. Ao confirmar, ele volta a enviar
          medições e o histórico é mantido.
        </Text>
      ) : (
        <Text>Confira se estes dados correspondem ao equipamento que você ligou.</Text>
      )}
      <Text>Modelo: {preview.modelo || preview.tipoDispositivo || "Não informado"}</Text>
      {!!preview.fabricante && <Text>Fabricante: {preview.fabricante}</Text>}
      <Text>Sensores:</Text>
      {preview.sensores.map((s) => (
        <Text key={s.sensorId}>
          • {s.nome} ({sensorType(s.tipo)}, {unit(s.unidade)})
        </Text>
      ))}
      {preview.reconnectable?.length > 0 && (
        <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
          <Text style={styles.label}>Como associar</Text>
          {preview.reconnectable.map((d) => (
            <Choice
              key={d.deviceId}
              title={`Reconectar “${d.nome}”`}
              detail="Mantém o histórico"
              selected={target === d.deviceId}
              onPress={() => {
                setTarget(d.deviceId);
                setNome(d.nome);
              }}
            />
          ))}
          <Choice
            title="Adicionar como um novo dispositivo"
            selected={target === ""}
            onPress={() => {
              setTarget("");
              setNome(preview.nomeSugerido || "");
            }}
          />
        </View>
      )}
      <Field label="Nome do dispositivo" value={nome} onChangeText={setNome} maxLength={80} />
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      <Button onPress={confirm} disabled={busy || !nome.trim()}>
        {busy ? "Associando…" : reconnecting ? "Reconectar dispositivo" : "Associar dispositivo"}
      </Button>
      <Button
        onPress={() => {
          setPreview(null);
          setError("");
        }}
      >
        Cancelar
      </Button>
    </Panel>
  );
}
