import { useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, shadow } from '../constants/theme';
import { useAuth } from '../contexts/AuthContext';
import { useIoTNotifications } from '../contexts/IoTNotificationContext';

const logo = require('../../assets/web/logo.png');

export function CeosHeader({ back = false }) {
  const router = useRouter();
  const { user } = useAuth();
  const { count } = useIoTNotifications();
  const [menuOpen, setMenuOpen] = useState(false);

  function navigate(href) {
    setMenuOpen(false);
    router.push(href);
  }

  return <SafeAreaView edges={['top']} style={styles.safe}><View style={styles.wrapper}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel={back ? 'Voltar' : 'Abrir menu'} onPress={() => back ? router.back() : setMenuOpen((current) => !current)} style={styles.leading}><Text style={styles.leadingText}>{back ? '‹' : '☰'}</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Página inicial do Céos" onPress={() => router.replace('/(app)')} style={styles.brand}><Image source={logo} style={styles.logo} resizeMode="contain" /><Text style={styles.name}>Céos</Text></Pressable>
      <View style={styles.actions}><Pressable accessibilityRole="button" accessibilityLabel="Central de ajuda" onPress={() => navigate('/faq')} style={styles.help}><Text style={styles.helpText}>Ajuda</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={user ? 'Perfil' : 'Entrar'} onPress={() => navigate(user ? '/(app)/profile' : '/login')} style={styles.account}><Text style={styles.accountText}>{user ? 'Perfil' : 'Entrar'}</Text></Pressable></View>
    </View>
    {user && <Pressable accessibilityRole="button" accessibilityLabel={`Notificações IoT: ${count} não lidas`} onPress={() => navigate({ pathname: '/(app)/iot', params: { tab: 'notifications' } })}><Text style={{ color: colors.white, padding: 8, textAlign: 'right' }}>🔔 Meu IoT ({count})</Text></Pressable>}
    {menuOpen ? <View style={styles.menu}>
      <Text style={styles.menuTitle}>Ambiente de Estudo</Text>
      <View style={styles.subjects}><Pressable accessibilityRole="button" accessibilityLabel="Matemática" onPress={() => navigate({ pathname: '/(app)/calculators', params: { area: 'matematica' } })} style={[styles.subject, { borderColor: colors.math }]}><Text style={[styles.subjectText, { color: colors.math }]}>Matemática</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Química" onPress={() => navigate({ pathname: '/(app)/calculators', params: { area: 'quimica' } })} style={[styles.subject, { borderColor: colors.chemistry }]}><Text style={[styles.subjectText, { color: colors.chemistry }]}>Química</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Física" onPress={() => navigate({ pathname: '/(app)/calculators', params: { area: 'fisica' } })} style={[styles.subject, { borderColor: colors.physics }]}><Text style={[styles.subjectText, { color: colors.physics }]}>Física</Text></Pressable></View>
      {user ? <View style={styles.menuLinks}><Pressable accessibilityRole="button" accessibilityLabel="Favoritos" onPress={() => navigate('/(app)/favorites')}><Text style={styles.menuLink}>★ Favoritos</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Funções Personalizadas" onPress={() => navigate('/(app)/custom-functions')}><Text style={styles.menuLink}>ƒ(x) Funções Personalizadas</Text></Pressable></View> : null}
      <View style={styles.menuLinks}><Pressable accessibilityRole="button" accessibilityLabel="Central de ajuda" onPress={() => navigate('/faq')}><Text style={styles.menuLink}>Central de Ajuda</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Planos" onPress={() => { setMenuOpen(false); Alert.alert('Planos', 'Os planos estarão disponíveis em breve.'); }}><Text style={styles.menuLink}>Planos</Text></Pressable></View>
    </View> : null}
  </View></SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { backgroundColor: colors.nav }, wrapper: { zIndex: 20, backgroundColor: colors.nav }, header: { minHeight: 58, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.nav, gap: 5, ...shadow }, leading: { width: 30, minHeight: 42, justifyContent: 'center', alignItems: 'center' }, leadingText: { color: colors.white, fontSize: 27, lineHeight: 30, fontWeight: '700' }, brand: { flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1 }, logo: { width: 31, height: 31 }, name: { color: colors.white, fontFamily: 'serif', fontSize: 24, fontWeight: '800' }, actions: { flexDirection: 'row', alignItems: 'center', gap: 2 }, help: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 5 }, helpText: { color: colors.white, fontSize: 12, fontWeight: '800' }, account: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 8, borderRadius: 5, backgroundColor: colors.white }, accountText: { color: colors.nav, fontSize: 12, fontWeight: '800' }, menu: { backgroundColor: colors.white, padding: 16, gap: 13, borderBottomWidth: 1, borderBottomColor: colors.border, ...shadow }, menuTitle: { color: colors.text, fontSize: 16, fontWeight: '800' }, subjects: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, subject: { minHeight: 35, justifyContent: 'center', paddingHorizontal: 11, borderRadius: 5, borderWidth: 2 }, subjectText: { fontSize: 13, fontWeight: '800' }, menuLinks: { gap: 12, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 13 }, menuLink: { color: colors.nav, fontSize: 15, fontWeight: '800' },
});
