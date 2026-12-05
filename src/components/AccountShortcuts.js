import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, shadow } from '../constants/theme';
import { useAuth } from '../contexts/AuthContext';
import { PrimaryButton } from './PrimaryButton';

// Atalhos da conta na tela inicial: sem sessão, criar conta ou entrar; com sessão, favoritos, funções do usuário e
// histórico a um toque (antes ficavam só no menu ☰, no Perfil ou no fim da lista de calculadoras).
const SHORTCUTS = [
  { icon: '★', label: 'Favoritos', detail: 'Calculadoras e funções marcadas', href: '/(app)/favorites' },
  { icon: 'ƒ(x)', label: 'Minhas funções', detail: 'Fórmulas criadas por você', href: '/(app)/custom-functions' },
  { icon: '↺', label: 'Histórico', detail: 'Seus cálculos salvos', href: '/(app)/history' },
];

export function AccountShortcuts() {
  const { user } = useAuth();
  const router = useRouter();
  if (!user) {
    return <View style={styles.card}>
      <Text style={styles.title}>Sua conta no Céos</Text>
      <Text style={styles.detail}>Crie uma conta grátis para salvar o histórico, favoritar calculadoras e criar suas próprias funções.</Text>
      <PrimaryButton title="Criar conta grátis" onPress={() => router.push('/register')} />
      <PrimaryButton title="Já tenho conta: entrar" variant="outline" onPress={() => router.push('/login')} />
    </View>;
  }
  return <View style={styles.card}>
    <Text style={styles.title}>Acesso rápido</Text>
    <View style={styles.row}>
      {SHORTCUTS.map((item) => <Pressable key={item.href} accessibilityRole="button" accessibilityLabel={`${item.label}: ${item.detail}`} onPress={() => router.push(item.href)} style={({ pressed }) => [styles.tile, pressed && styles.pressed]}>
        <Text style={styles.icon} importantForAccessibility="no" accessibilityElementsHidden>{item.icon}</Text>
        <Text style={styles.tileLabel}>{item.label}</Text>
      </Pressable>)}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, gap: 12, borderTopWidth: 4, borderTopColor: colors.primary, ...shadow },
  title: { color: colors.text, fontSize: 19, fontWeight: '800' },
  detail: { color: colors.muted, lineHeight: 21 },
  row: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, minHeight: 84, borderRadius: 12, borderWidth: 2, borderColor: colors.primary, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', gap: 4, padding: 8 },
  icon: { color: colors.primaryDark, fontSize: 22, fontWeight: '800' },
  tileLabel: { color: colors.primaryDark, fontSize: 14, fontWeight: '800', textAlign: 'center' },
  pressed: { opacity: 0.75, transform: [{ scale: 0.98 }] },
});
