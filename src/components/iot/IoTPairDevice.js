import { useState } from "react";
import { Text, View } from "react-native";
import { iotService } from "../../services/iotService";
import { Button, Field, Panel, styles } from "./IoTComponents";
import { formatPairingCode, isPairingCodeComplete, sensorType, unit } from "./presentation";

// Mesmo fluxo do Web: o dispositivo exibe um código temporário e o usuário o confirma aqui.
// Nenhum token é exibido; a credencial vai direto da API para o dispositivo.
export function IoTPairDevice({ onPaired }) {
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
      setPreview(data);
      setNome(data.nomeSugerido || "");
      setTarget("");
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
        <Text style={styles.title}>Adicionar dispositivo</Text>
        <Text>1. Ligue o dispositivo (ou inicie a simulação no Wokwi).</Text>
        <Text>2. Ele exibirá um código de associação de 8 caracteres.</Text>
        <Text>3. Digite o código abaixo. Ele vale 10 minutos e só pode ser usado uma vez.</Text>
        <Field
          label="Código exibido no dispositivo"
          value={code}
          onChangeText={(v) => setCode(formatPairingCode(v))}
          placeholder="XXXX-XXXX"
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          maxLength={9}
          style={[styles.input, { fontSize: 24, letterSpacing: 4 }]}
        />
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

  return (
    <Panel>
      <Text style={styles.title}>Confirmar dispositivo</Text>
      <Text>Confira se estes dados correspondem ao equipamento que você ligou.</Text>
      <Text>Modelo: {preview.modelo || preview.tipoDispositivo || "Não informado"}</Text>
      {!!preview.fabricante && <Text>Fabricante: {preview.fabricante}</Text>}
      {!!preview.hardwareId && <Text selectable>Identificador do hardware: {preview.hardwareId}</Text>}
      <Text>Sensores:</Text>
      {preview.sensores.map((s) => (
        <Text key={s.sensorId}>
          • {s.nome} ({sensorType(s.tipo)}, {unit(s.unidade)})
        </Text>
      ))}
      {preview.reconnectable?.length > 0 && (
        <View>
          <Text style={styles.label}>Como associar</Text>
          <Button onPress={() => setTarget("")} disabled={target === ""}>
            Como um novo dispositivo
          </Button>
          {preview.reconnectable.map((d) => (
            <Button
              key={d.deviceId}
              disabled={target === d.deviceId}
              onPress={() => {
                setTarget(d.deviceId);
                setNome(d.nome);
              }}
            >
              {`Reconectar “${d.nome}” (mantém o histórico)`}
            </Button>
          ))}
        </View>
      )}
      <Field label="Nome do dispositivo" value={nome} onChangeText={setNome} maxLength={80} />
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      <Button onPress={confirm} disabled={busy || !nome.trim()}>
        {busy ? "Associando…" : "Associar dispositivo"}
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
