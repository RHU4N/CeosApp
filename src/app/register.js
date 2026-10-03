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
import { authService } from '../services/authService';

export default function RegisterScreen() {
  const router = useRouter(); const [form, setForm] = useState({ nome: '', email: '', telefone: '', senha: '', confirmaSenha: '' }); const [loading, setLoading] = useState(false); const [error, setError] = useState(''); const update = (key) => (value) => setForm((current) => ({ ...current, [key]: value }));
  async function submit() { setError(''); if (Object.values(form).some((value) => !value.trim())) { setError('Preencha todos os campos.'); return; } setLoading(true); try { await authService.register(form); router.replace('/login'); } catch (nextError) { setError(nextError.message || 'Não foi possível criar a conta.'); } finally { setLoading(false); } }
  return <SafeAreaView style={styles.safe} edges={['left', 'right']}><CeosHeader back /><KeyboardAvoidingView behavior={Platform.select({ ios: 'padding', default: undefined })} style={styles.flex}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><View style={styles.card}><Text style={styles.title}>Criar conta</Text><Text style={styles.detail}>Cadastre-se para salvar seus cálculos e personalizar sua experiência.</Text><View style={styles.form}><FormInput label="Nome" value={form.nome} onChangeText={update('nome')} autoCapitalize="words" editable={!loading} /><FormInput label="E-mail" value={form.email} onChangeText={update('email')} keyboardType="email-address" autoCapitalize="none" editable={!loading} /><FormInput label="Telefone" value={form.telefone} onChangeText={update('telefone')} keyboardType="phone-pad" editable={!loading} /><FormInput label="Senha" value={form.senha} onChangeText={update('senha')} secureTextEntry autoCapitalize="none" editable={!loading} /><FormInput label="Confirmar senha" value={form.confirmaSenha} onChangeText={update('confirmaSenha')} secureTextEntry autoCapitalize="none" editable={!loading} returnKeyType="go" onSubmitEditing={submit} /><ErrorMessage message={error} /><PrimaryButton title="Criar conta" loading={loading} onPress={submit} /><Text style={styles.login}>Já tem uma conta? <Link href="/login" style={styles.link}>Entrar</Link></Text></View></View><CeosFooter /></ScrollView></KeyboardAvoidingView></SafeAreaView>;
}
const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: colors.background }, flex: { flex: 1 }, content: { flexGrow: 1, padding: 24, paddingBottom: 0, gap: 24 }, card: { backgroundColor: colors.surface, borderRadius: 16, padding: 20, gap: 10, borderTopWidth: 4, borderTopColor: colors.chemistry, ...shadow }, title: { color: colors.text, fontSize: 25, fontWeight: '800', textAlign: 'center' }, detail: { color: colors.muted, textAlign: 'center', lineHeight: 20 }, form: { gap: 14, marginTop: 4 }, login: { color: colors.muted, textAlign: 'center' }, link: { color: colors.chemistry, fontWeight: '800' } });
