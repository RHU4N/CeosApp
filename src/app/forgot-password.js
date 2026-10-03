import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CeosHeader } from '../components/CeosHeader';
import { CeosFooter } from '../components/CeosFooter';
import { PrimaryButton } from '../components/PrimaryButton';
import { colors, shadow } from '../constants/theme';

export default function ForgotPasswordScreen() {
  return <SafeAreaView style={styles.safe} edges={['left', 'right']}><CeosHeader back /><ScrollView contentContainerStyle={styles.content}><View style={styles.card}><Text style={styles.title}>Recuperar senha</Text><Text style={styles.text}>A recuperação de senha ainda não está disponível. Use a troca de senha após entrar na sua conta.</Text><PrimaryButton title="Indisponível" disabled /><Link href="/login" style={styles.link}>Voltar para o login</Link></View><CeosFooter /></ScrollView></SafeAreaView>;
}
const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: colors.background }, content: { flexGrow: 1, justifyContent: 'center', padding: 24, paddingBottom: 0, gap: 24 }, card: { backgroundColor: colors.surface, borderRadius: 16, padding: 20, gap: 16, borderTopWidth: 4, borderTopColor: colors.chemistry, ...shadow }, title: { color: colors.text, fontSize: 24, fontWeight: '800', textAlign: 'center' }, text: { color: colors.muted, textAlign: 'center', lineHeight: 22 }, link: { color: colors.chemistry, fontWeight: '800', textAlign: 'center' } });
