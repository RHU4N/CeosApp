import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../constants/theme';

export function ChoiceChips({ label, value, options, onChange, disabled, color = colors.primary }) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.options}>
        {options.map((option) => {
          const selected = option.value === value;
          return <Pressable key={option.value} accessibilityRole="radio" accessibilityState={{ selected, disabled: Boolean(disabled) }} disabled={disabled} onPress={() => onChange(option.value)} style={({ pressed }) => [styles.chip, selected && { backgroundColor: color, borderColor: color }, pressed && !disabled && styles.pressed]}><Text style={[styles.chipText, selected && styles.selectedText]}>{option.label}</Text></Pressable>;
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 }, label: { color: colors.text, fontSize: 14, fontWeight: '600' }, options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 40, justifyContent: 'center', borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: 14 },
  chipText: { color: colors.text, fontSize: 14, fontWeight: '600' }, selectedText: { color: colors.white }, pressed: { opacity: 0.8 },
});
