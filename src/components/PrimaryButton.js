import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '../constants/theme';

export function PrimaryButton({ title, onPress, loading, disabled, variant = 'primary', style }) {
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [styles.button, styles[variant], inactive && styles.disabled, pressed && !inactive && styles.pressed, style]}
    >
      {variant === 'primary' && !inactive ? <LinearGradient pointerEvents="none" colors={[colors.primary, colors.primaryDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.gradient} /> : null}
      {loading ? <ActivityIndicator color={variant === 'outline' ? colors.primary : '#FFFFFF'} /> : <Text style={[styles.label, variant === 'outline' && styles.outlineLabel]}>{title}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  primary: { backgroundColor: colors.primary, overflow: 'hidden' },
  outline: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.primary },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.82, transform: [{ scale: 0.99 }] },
  label: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  outlineLabel: { color: colors.primary },
  gradient: { ...StyleSheet.absoluteFillObject, borderRadius: 12 },
});
