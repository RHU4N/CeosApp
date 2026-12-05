import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CeosHeader } from '../components/CeosHeader';
import { CeosFooter } from '../components/CeosFooter';
import { FormInput } from '../components/FormInput';
import { PrimaryButton } from '../components/PrimaryButton';
import { ErrorMessage } from '../components/Feedback';
import { colors, shadow } from '../constants/theme';
import { authService } from '../services/authService';
import { PASSWORD_HINT, normalizeEmail, normalizeName, registrationErrors } from '../domain/accountRules';

const FIELDS = ['nome', 'email', 'telefone', 'senha', 'confirmarSenha'];
// A API usa confirmaSenha; o formulário, confirmarSenha.
const apiField = (field) => (field === 'confirmaSenha' ? 'confirmarSenha' : field);

// Monta o corpo enviado à API (mesmas regras da Web; a API é a fonte da verdade).
export function registrationPayload(form) {
  return {
    nome: normalizeName(form.nome),
    email: normalizeEmail(form.email),
    telefone: form.telefone.trim(),
    senha: form.senha,
    confirmaSenha: form.confirmarSenha,
  };
}

export default function RegisterScreen() {
  const router = useRouter();
  const [form, setForm] = useState({ nome: '', email: '', telefone: '', senha: '', confirmarSenha: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const nomeRef = useRef(null);
  const emailRef = useRef(null);
  const telefoneRef = useRef(null);
  const senhaRef = useRef(null);
  const confirmarSenhaRef = useRef(null);
  const update = (key) => (value) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors(({ [key]: _removed, ...rest }) => rest);
  };
  const focusFirst = (found) => {
    const first = FIELDS.find((field) => found[field]);
    const refs = { nome: nomeRef, email: emailRef, telefone: telefoneRef, senha: senhaRef, confirmarSenha: confirmarSenhaRef };
    /* istanbul ignore else -- todo campo validado (local ou pela API) está em FIELDS; a guarda evita foco em ref inexistente. */
    if (first) setTimeout(() => refs[first].current?.focus(), 0);
  };

  async function submit() {
    if (loading) return;
    setError('');
    const found = registrationErrors(form);
    setErrors(found);
    if (Object.keys(found).length) {
      focusFirst(found);
      return;
    }
    setLoading(true);
    try {
      const payload = registrationPayload(form);
      await authService.register(payload);
      // O login abre com o e-mail preenchido e a confirmação de que a conta foi criada.
      router.replace({ pathname: '/login', params: { email: payload.email, cadastro: '1' } });
    } catch (nextError) {
      // Os dados digitados são mantidos; se a API indicar o campo, o erro aparece nele.
      const field = apiField(nextError?.field || nextError?.details?.field);
      if (FIELDS.includes(field)) {
        setErrors({ [field]: nextError.message });
        focusFirst({ [field]: true });
      } else setError(nextError.message || 'Não foi possível criar a conta.');
    } finally {
      setLoading(false);
    }
  }

  const input = (field) => ({
    value: form[field],
    onChangeText: update(field),
    error: errors[field],
    editable: !loading,
  });

  return (
    <SafeAreaView style={styles.safe} edges={['left', 'right']}>
      <CeosHeader back />
      <KeyboardAvoidingView behavior={Platform.select({ ios: 'padding', default: undefined })} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.title} accessibilityRole="header">Criar conta</Text>
            <Text style={styles.detail}>Cadastre-se para salvar seus cálculos e personalizar sua experiência.</Text>
            <Text style={styles.detail}>Campos com * são obrigatórios.</Text>
            <View style={styles.form}>
              <FormInput label="Nome *" ref={nomeRef} {...input('nome')} placeholder="Ex.: Ana Souza" autoCapitalize="words" autoComplete="name" textContentType="name" returnKeyType="next" />
              <FormInput label="E-mail *" ref={emailRef} {...input('email')} placeholder="nome@exemplo.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" returnKeyType="next" />
              <FormInput label="Telefone (opcional)" ref={telefoneRef} {...input('telefone')} placeholder="(11) 91234-5678" keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" returnKeyType="next" />
              <FormInput label="Senha *" ref={senhaRef} {...input('senha')} hint={PASSWORD_HINT} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="password-new" textContentType="newPassword" returnKeyType="next" />
              <FormInput label="Confirmar senha *" ref={confirmarSenhaRef} {...input('confirmarSenha')} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="password-new" textContentType="newPassword" returnKeyType="go" onSubmitEditing={submit} />
              <ErrorMessage message={error} />
              <PrimaryButton title="Criar conta" loading={loading} onPress={submit} />
              <Text style={styles.login}>Já tem uma conta? <Link href="/login" style={styles.link}>Entrar</Link></Text>
            </View>
          </View>
          <CeosFooter />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: colors.background }, flex: { flex: 1 }, content: { flexGrow: 1, padding: 24, paddingBottom: 0, gap: 24 }, card: { backgroundColor: colors.surface, borderRadius: 16, padding: 20, gap: 10, borderTopWidth: 4, borderTopColor: colors.chemistry, ...shadow }, title: { color: colors.text, fontSize: 25, fontWeight: '800', textAlign: 'center' }, detail: { color: colors.muted, textAlign: 'center', lineHeight: 20 }, form: { gap: 14, marginTop: 4 }, login: { color: colors.muted, textAlign: 'center' }, link: { color: colors.chemistry, fontWeight: '800' } });
