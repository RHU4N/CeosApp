import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { colors, radii, spacing } from "../../constants/theme";
import { unit, date, number, sensorType } from './presentation';
export { unit, date, statuses } from './presentation';
export const pending = [
  "QUEUED",
  "WAITING_FOR_DEVICE",
  "MEASURING",
  "PROCESSING",
];
export function Button({ children, onPress, disabled }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, disabled && { opacity: 0.5 }]}
    >
      <Text style={styles.buttonText}>{children}</Text>
    </Pressable>
  );
}
// Opção de escolha única (papel "radio" para leitores de tela).
export function Choice({ title, detail, selected, onPress }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={detail ? `${title}. ${detail}` : title}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[styles.choice, selected && styles.choiceSelected]}
    >
      <Text style={styles.choiceTitle}>{selected ? "◉ " : "○ "}{title}</Text>
      {!!detail && <Text style={styles.choiceDetail}>{detail}</Text>}
    </Pressable>
  );
}
export function Panel({ children }) {
  return <View style={styles.panel}>{children}</View>;
}
export function Field({ label, ...props }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        style={styles.input}
        placeholderTextColor={colors.muted}
        {...props}
      />
    </View>
  );
}
export function MeasurementCard({ sensor, measurement }) {
  return (
    <Panel>
      <Text style={styles.title}>{sensor.nome}</Text>
      <Text style={styles.value}>
        {measurement
          ? `${number(measurement.valor)} ${unit(measurement.unidade)}`
          : "Sem medição"}
      </Text>
      <Text>{sensorType(sensor.tipo)}</Text>
      {measurement && (
        <>
          <Text>{date(measurement.timestamp)}</Text>
          <Text>
            {measurement.metadata?.timestampOrigin === "collectedAt"
              ? "Coletado no dispositivo"
              : "Recebido no servidor"}
          </Text>
        </>
      )}
    </Panel>
  );
}
// Native, accessible time indicators. Values and dates remain selectable without canvas tooltips.
export function IoTIndicators({ sensor, measurements }) {
  const values = measurements
    .filter(
      (m) => m.sensorId === sensor.sensorId && m.unidade === sensor.unidade && Number.isFinite(m.valor) && Number.isFinite(Date.parse(m.timestamp)),
    )
    .slice(0, 8)
    .reverse();
  const min = Math.min(...values.map((m) => m.valor)),
    max = Math.max(...values.map((m) => m.valor));
  return (
    <Panel>
      <Text style={styles.title}>
        {sensor.nome} · {unit(sensor.unidade)}
      </Text>
      {!values.length && <Text>Sem medições neste período.</Text>}
      {values.map((m) => (
        <View key={m.id || m._id} style={styles.sample}>
          <Text>
            {date(m.timestamp)} · {number(m.valor)} {unit(m.unidade)}
          </Text>
          <View style={styles.track}>
            <View
              style={[
                styles.bar,
                { width: `${10 + ((m.valor - min) / (max - min || 1)) * 90}%` },
              ]}
            />
          </View>
        </View>
      ))}
      <Text>
        Indicadores relativos entre {number(min)} e{" "}
        {number(max)} {unit(sensor.unidade)}. Somente amostras recebidas, sem interpolação.
      </Text>
    </Panel>
  );
}
export const styles = StyleSheet.create({
  page: { padding: 18, paddingBottom: 60, gap: 12 },
  title: { fontSize: 20, fontWeight: "700", color: colors.text },
  panel: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 18,
    gap: 10,
  },
  button: {
    minHeight: 44,
    backgroundColor: colors.primarySoft,
    padding: 12,
    borderRadius: 8,
    justifyContent: "center",
  },
  buttonText: { color: colors.primaryDark, fontWeight: "700" },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: "#a9bbce",
    padding: 10,
    borderRadius: 8,
    color: colors.text,
  },
  field: { gap: 6, marginVertical: 6 },
  label: { color: colors.text, fontWeight: "600" },
  value: { fontSize: 28, fontWeight: "700", color: colors.nav },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  error: { color: colors.danger },
  sample: { gap: 4 },
  track: { backgroundColor: colors.primarySoft, height: 8, borderRadius: 4 },
  bar: { height: 8, backgroundColor: colors.nav, borderRadius: 4 },
  choice: {
    minHeight: 44,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: 4,
  },
  choiceSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  choiceTitle: { color: colors.text, fontWeight: "700", fontSize: 16 },
  choiceDetail: { color: colors.muted },
  message: { color: colors.success, backgroundColor: colors.successSoft, padding: spacing.sm, borderRadius: radii.sm },
});
