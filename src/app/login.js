import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FormInput } from '../components/FormInput';
import { PrimaryButton } from '../components/PrimaryButton';
import { ErrorMessage } from '../components/Feedback';
import { colors, shadow } from '../constants/theme';
import { useAuth } from '../contexts/AuthContext';

export default function LoginScreen() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setError('');
    if (!email.trim() || !senha) { setError('Informe e-mail e senha para continuar.'); return; }
    setLoading(true);
    try { await login(email, senha); router.replace('/(app)'); }
    catch (nextError) { setError(nextError.message || 'Não foi possível entrar.'); }
    finally { setLoading(false); }
  }

  return <SafeAreaView style={styles.safe}><KeyboardAvoidingView behavior={Platform.select({ ios: 'padding', default: undefined })} style={styles.flex}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><View style={styles.brand}><Text style={styles.logo}>CEOS</Text><Text style={styles.subtitle}>Cálculos e estudos na palma da sua mão.</Text></View><View style={styles.card}><Text style={styles.title}>Entrar</Text><Text style={styles.detail}>Acesse seu histórico e suas ferramentas pessoais.</Text><View style={styles.form}><FormInput label="E-mail" value={email} onChangeText={setEmail} placeholder="voce@exemplo.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} editable={!loading} returnKeyType="next" /><FormInput label="Senha" value={senha} onChangeText={setSenha} placeholder="Sua senha" secureTextEntry autoCapitalize="none" autoCorrect={false} editable={!loading} returnKeyType="go" onSubmitEditing={submit} /><ErrorMessage message={error} /><PrimaryButton title="Entrar" loading={loading} onPress={submit} /><Text style={styles.register}>Ainda não tem conta? <Link href="/register" style={styles.link}>Cadastre-se</Link></Text></View></View></ScrollView></KeyboardAvoidingView></SafeAreaView>;
}

const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: colors.background }, flex: { flex: 1 }, content: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 28 }, brand: { gap: 8 }, logo: { color: colors.primary, fontSize: 38, fontWeight: '800', letterSpacing: 1 }, subtitle: { color: colors.muted, fontSize: 16, lineHeight: 23 }, card: { backgroundColor: colors.surface, borderRadius: 20, padding: 20, gap: 8, ...shadow }, title: { color: colors.text, fontSize: 25, fontWeight: '800' }, detail: { color: colors.muted, lineHeight: 20 }, form: { gap: 16, marginTop: 12 }, register: { color: colors.muted, textAlign: 'center' }, link: { color: colors.primary, fontWeight: '700' } });
