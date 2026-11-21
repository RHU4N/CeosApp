import { useState } from "react";
import { Switch, Text, View } from "react-native";
import { iotService } from "../../services/iotService";
import { Button, Field, Panel, styles } from "./IoTComponents";
const weather = [
  {
    sensorId: "dht22-temperatura",
    nome: "Temperatura DHT22",
    tipo: "temperatura",
    unidade: "C",
  },
  {
    sensorId: "dht22-umidade",
    nome: "Umidade DHT22",
    tipo: "umidade",
    unidade: "%",
  },
  {
    sensorId: "bmp180-temperatura",
    nome: "Temperatura BMP180",
    tipo: "temperatura",
    unidade: "C",
  },
  {
    sensorId: "bmp180-pressao",
    nome: "Pressão BMP180",
    tipo: "pressao",
    unidade: "hPa",
  },
];
export function Provisioning({ value, onClose }) {
  return (
    <Panel>
      <Text style={styles.title}>Configure o dispositivo</Text>
      <Text>
        Token exibido uma única vez. Expira em 15 minutos. Não publique em
        projetos Wokwi.
      </Text>
      <Text selectable>Identificador do dispositivo: {value.device.deviceId}</Text>
      <Text selectable>Token de pareamento: {value.provisioningToken}</Text>
      <Text>
        Envie os dois campos por HTTPS para /iot/device/pair na API CEOS e
        guarde o deviceToken retornado no firmware. Medições: Azure Function
        /api/iot/measurements.
      </Text>
      <Button onPress={onClose}>Concluir configuração</Button>
    </Panel>
  );
}
export function IoTDeviceSetup({ onSaved }) {
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [remote, setRemote] = useState(true);
  const [sensors, setSensors] = useState(JSON.stringify(weather, null, 2));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await iotService.post("/iot/devices", {
        nome,
        descricao,
        sensores: JSON.parse(sensors),
        tipoDispositivo: "http-json",
        capacidades: {
          supportsPush: true,
          supportsOnDemand: remote,
          supportsCommandPolling: remote,
          supportsMultipleSensors: true,
        },
      });
      onSaved(result);
    } catch (e) {
      setError(e instanceof SyntaxError ? 'JSON dos sensores inválido. Verifique a lista antes de cadastrar.' : e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel>
      <Text style={styles.title}>Adicionar dispositivo HTTP</Text>
      <Field label="Nome" value={nome} onChangeText={setNome} maxLength={80} />
      <Field
        label="Descrição"
        value={descricao}
        onChangeText={setDescricao}
        maxLength={500}
      />
      <View style={styles.row}>
        <Switch
          value={remote}
          onValueChange={setRemote}
          accessibilityLabel="Permite medições sob demanda"
        />
        <Text>Dispositivo permite medir sob demanda e consultar comandos</Text>
      </View>
      <Field
        label="Sensores (JSON editável)"
        multiline
        value={sensors}
        onChangeText={setSensors}
        style={[styles.input, { height: 220, textAlignVertical: "top" }]}
      />
      <Text>Adapte a lista ao equipamento real.</Text>
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      <Button onPress={save} disabled={busy}>
        {busy ? "Cadastrando…" : "Cadastrar e gerar pareamento"}
      </Button>
    </Panel>
  );
}
