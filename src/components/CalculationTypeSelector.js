import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useState } from 'react';
import { ChoiceChips } from './ChoiceChips';
import { colors, radii } from '../constants/theme';

export function CalculationTypeSelector({ label, value, options, onChange, disabled, theme = { color: colors.primary, soft: colors.primarySoft, dark: colors.primaryDark } }) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  if (options.length <= 3) {
    return <ChoiceChips label={label} value={value} options={options} onChange={onChange} disabled={disabled} color={theme.color} />;
  }

  function select(next) {
    setOpen(false);
    onChange(next);
  }

  return <View style={styles.container}>
    <Text style={styles.label}>{label}</Text>
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open, disabled: Boolean(disabled) }}
      accessibilityLabel={`${label}: ${selected?.label || 'Selecionar operação'}`}
      disabled={disabled}
      onPress={() => setOpen(true)}
      style={[styles.trigger, { borderColor: theme.color }, disabled && styles.disabled]}
    >
      <Text style={[styles.triggerText, { color: theme.dark }]}>{selected?.label}</Text>
      <Text style={[styles.chevron, { color: theme.color }]}>⌄</Text>
    </Pressable>
    <Modal transparent visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>
      <Pressable accessibilityRole="button" accessibilityLabel="Fechar opções" style={styles.backdrop} onPress={() => setOpen(false)}>
        <Pressable accessible={false} style={styles.menu} onPress={(event) => event.stopPropagation()}>
          <Text style={styles.menuTitle}>{label}</Text>
          <ScrollView contentContainerStyle={styles.optionList} showsVerticalScrollIndicator>
          {options.map((option) => {
            const active = option.value === value;
            return <Pressable key={option.value} accessibilityRole="radio" accessibilityLabel={option.label} accessibilityState={{ selected: active }} onPress={() => select(option.value)} style={[styles.option, active && { backgroundColor: theme.soft }]}>
              <Text style={[styles.optionText, active && { color: theme.dark }]}>{option.label}</Text>
              {active ? <Text style={{ color: theme.color }}>✓</Text> : null}
            </Pressable>;
          })}</ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  </View>;
}

const styles = StyleSheet.create({
  container: { gap: 8 }, label: { color: colors.text, fontSize: 14, fontWeight: '600' },
  trigger: { minHeight: 48, borderWidth: 1, borderRadius: radii.md, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.surface },
  triggerText: { fontSize: 15, fontWeight: '700' }, chevron: { fontSize: 22, fontWeight: '700' }, disabled: { opacity: 0.55 },
  backdrop: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: colors.overlay },
  menu: { maxHeight: '80%', borderRadius: radii.lg, backgroundColor: colors.surface, padding: 16 },
  menuTitle: { color: colors.text, fontSize: 17, fontWeight: '800', marginBottom: 4 },
  optionList: { gap: 4, paddingBottom: 2 },
  option: { minHeight: 48, borderRadius: radii.sm, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  optionText: { color: colors.text, fontSize: 15, fontWeight: '600' },
});
