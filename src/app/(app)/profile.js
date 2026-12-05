import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '../../components/Screen';
import { EmptyState, ErrorMessage } from '../../components/Feedback';
import { FormInput } from '../../components/FormInput';
import { PrimaryButton } from '../../components/PrimaryButton';
import { colors, shadow } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { authService } from '../../services/authService';

export default function ProfileScreen() {
  const { user, logout, updateUser } = useAuth(); const router = useRouter();
  const [nome, setNome] = useState(user?.nome || ''); const [telefone, setTelefone] = useState(user?.telefone || ''); const [saving, setSaving] = useState(false); const [error, setError] = useState('');
  async function save() { setError(''); if (!nome.trim()) { setError('Informe seu nome.'); return; } setSaving(true); try { const updated = await authService.updateUser(user.id, { nome: nome.trim(), telefone: telefone.trim() }); await updateUser(updated); } catch (nextError) { setError(nextError.message || 'Não foi possível atualizar o perfil.'); } finally { setSaving(false); } }
  function confirmLogout() { Alert.alert('Sair da conta?', 'Os tokens armazenados neste dispositivo serão removidos.', [{ text: 'Cancelar', style: 'cancel' }, { text: 'Sair', style: 'destructive', onPress: async () => { await logout(); router.replace('/login'); } }]); }
  // Sem sessão (aba "Entrar", link externo ou logo após sair): convite para entrar, sem redirecionar durante a montagem.
  if (!user) return <Screen><View style={styles.content}><EmptyState title="Entre na sua conta" detail="Entre para ver seu perfil, histórico, favoritos e funções personalizadas." /><PrimaryButton title="Entrar" onPress={() => router.push('/login')} /><PrimaryButton title="Criar conta grátis" variant="outline" onPress={() => router.push('/register')} /></View></Screen>;
  return <Screen><KeyboardAvoidingView style={styles.flex} behavior={Platform.select({ ios: 'padding', default: undefined })}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><Text style={styles.title}>Perfil</Text><View style={styles.identity}><Text style={styles.initial}>{(user?.nome || 'U').charAt(0).toUpperCase()}</Text><View><Text style={styles.name}>{user?.nome}</Text><Text style={styles.email}>{user?.email}</Text></View></View><View style={styles.card}><Text style={styles.cardTitle}>Informações pessoais</Text><FormInput label="Nome" value={nome} onChangeText={setNome} autoCapitalize="words" editable={!saving} /><FormInput label="Telefone" value={telefone} onChangeText={setTelefone} keyboardType="phone-pad" editable={!saving} /><ErrorMessage message={error} /><PrimaryButton title="Salvar alterações" loading={saving} onPress={save} /></View><View style={styles.card}><Text style={styles.cardTitle}>Minha conta</Text><PrimaryButton title="Meus favoritos" variant="outline" onPress={() => router.push('/(app)/favorites')} /><PrimaryButton title="Funções personalizadas" variant="outline" onPress={() => router.push('/(app)/custom-functions')} /><PrimaryButton title="Sair da conta" variant="outline" onPress={confirmLogout} /></View></ScrollView></KeyboardAvoidingView></Screen>;
}
const styles = StyleSheet.create({ flex: { flex: 1 }, content: { padding: 20, gap: 16 }, title: { color: colors.text, fontSize: 26, fontWeight: '800' }, identity: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: 16, padding: 16, ...shadow }, initial: { width: 48, height: 48, borderRadius: 24, overflow: 'hidden', textAlign: 'center', textAlignVertical: 'center', color: colors.white, backgroundColor: colors.primary, fontSize: 22, fontWeight: '800' }, name: { color: colors.text, fontWeight: '800', fontSize: 17 }, email: { color: colors.muted, marginTop: 3 }, card: { gap: 12, padding: 16, backgroundColor: colors.surface, borderRadius: 16, ...shadow }, cardTitle: { color: colors.text, fontSize: 17, fontWeight: '800' } });
