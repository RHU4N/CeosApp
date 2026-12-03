import { forwardRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../constants/theme';

// Campo de formulário com rótulo visível e acessível, erro anunciado e, para senhas
// (secureTextEntry), botão mostrar/ocultar. Funciona com o preenchimento automático do Android.
export const FormInput = forwardRef(function FormInput({ label, error, hint, style, secureTextEntry, ...props }, ref) {
  const [visible, setVisible] = useState(false);
  const hidden = secureTextEntry && !visible;
  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.row}>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={error || hint}
          placeholderTextColor={colors.muted}
          secureTextEntry={hidden}
          style={[styles.input, secureTextEntry && styles.inputWithToggle, error && styles.inputError, style]}
          {...props}
        />
        {secureTextEntry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Ocultar senha' : 'Mostrar senha'}
            accessibilityState={{ selected: visible }}
            onPress={() => setVisible((v) => !v)}
            style={styles.toggle}
            hitSlop={8}
          >
            <Text style={styles.toggleText}>{visible ? 'Ocultar' : 'Mostrar'}</Text>
          </Pressable>
        ) : null}
      </View>
      {hint && !error ? <Text style={styles.hint}>{hint}</Text> : null}
      {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: { gap: 6 },
  label: { color: colors.text, fontSize: 14, fontWeight: '600' },
  row: { justifyContent: 'center' },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 10, paddingHorizontal: 14, color: colors.text, fontSize: 16 },
  inputWithToggle: { paddingRight: 84 },
  inputError: { borderColor: colors.danger },
  toggle: { position: 'absolute', right: 6, minHeight: 44, minWidth: 72, alignItems: 'center', justifyContent: 'center' },
  toggleText: { color: colors.primaryDark, fontWeight: '700' },
  hint: { color: colors.muted, fontSize: 13 },
  error: { color: colors.danger, fontSize: 13 },
});
