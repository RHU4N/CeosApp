import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CeosHeader } from '../components/CeosHeader';
import { CeosFooter } from '../components/CeosFooter';
import { FormInput } from '../components/FormInput';
import { PrimaryButton } from '../components/PrimaryButton';
import { ErrorMessage } from '../components/Feedback';
import { colors, shadow } from '../constants/theme';
import { useAuth } from '../contexts/AuthContext';

export default function LoginScreen() {
  const { login } = useAuth(); const router = useRouter(); const [email, setEmail] = useState(''); const [senha, setSenha] = useState(''); const [loading, setLoading] = useState(false); const [error, setError] = useState('');
  async function submit() { setError(''); if (!email.trim() || !senha) { setError('Informe e-mail e senha para continuar.'); return; } setLoading(true); try { await login(email, senha); router.replace('/(app)'); } catch (nextError) { setError(nextError.message || 'Não foi possível entrar.'); } finally { setLoading(false); } }
  return <SafeAreaView style={styles.safe} edges={['left', 'right']}><CeosHeader back /><KeyboardAvoidingView behavior={Platform.select({ ios: 'padding', default: undefined })} style={styles.flex}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><View style={styles.intro}><Text style={styles.title}>Bem-vindo ao Céos</Text><Text style={styles.detail}>Entre para acessar seu histórico e suas ferramentas pessoais.</Text></View><View style={styles.card}><Text style={styles.cardTitle}>Entrar</Text><View style={styles.form}><FormInput label="E-mail" value={email} onChangeText={setEmail} placeholder="voce@exemplo.com" keyboardType="email-address" autoComplete="email" textContentType="username" autoCapitalize="none" autoCorrect={false} editable={!loading} returnKeyType="next" /><FormInput label="Senha" value={senha} onChangeText={setSenha} placeholder="Sua senha" secureTextEntry autoComplete="password" textContentType="password" autoCapitalize="none" autoCorrect={false} editable={!loading} returnKeyType="go" onSubmitEditing={submit} /><Link href="/forgot-password" style={styles.forgot}>Esqueci minha senha</Link><ErrorMessage message={error} /><PrimaryButton title="Entrar" loading={loading} onPress={submit} /><Text style={styles.register}>Ainda não tem conta? <Link href="/register" style={styles.link}>Cadastre-se</Link></Text></View></View><CeosFooter /></ScrollView></KeyboardAvoidingView></SafeAreaView>;
}
const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: colors.background }, flex: { flex: 1 }, content: { flexGrow: 1, padding: 24, paddingBottom: 0, gap: 24, justifyContent: 'center' }, intro: { alignItems: 'center', gap: 8 }, title: { color: colors.chemistry, fontSize: 29, fontWeight: '800', textAlign: 'center' }, detail: { color: colors.muted, fontSize: 16, lineHeight: 22, textAlign: 'center' }, card: { backgroundColor: colors.surface, borderRadius: 16, padding: 20, gap: 12, borderTopWidth: 4, borderTopColor: colors.chemistry, ...shadow }, cardTitle: { color: colors.text, fontSize: 24, fontWeight: '800', textAlign: 'center' }, form: { gap: 16 }, forgot: { color: colors.chemistry, fontWeight: '700', textAlign: 'right' }, register: { color: colors.muted, textAlign: 'center' }, link: { color: colors.chemistry, fontWeight: '800' } });
