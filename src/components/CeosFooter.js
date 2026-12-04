import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../constants/theme';

const logo = require('../../assets/web/logo.png');

export function CeosFooter() {
  return <View style={styles.footer}><View style={styles.brand}><Image source={logo} style={styles.logo} accessible={false} /><Text style={styles.name}>Céos</Text></View><Text style={styles.text}>Email de contato:</Text><Pressable accessibilityRole="link" accessibilityLabel="Enviar e-mail ao suporte: ceoscalculadora.suporte@gmail.com" onPress={() => Linking.openURL('mailto:ceoscalculadora.suporte@gmail.com')}><Text style={styles.email}>ceoscalculadora.suporte@gmail.com</Text></Pressable><Text style={styles.text}>© 2025 Céos</Text></View>;
}

const styles = StyleSheet.create({ footer: { alignSelf: 'stretch', alignItems: 'center', gap: 4, marginTop: 'auto', paddingHorizontal: 20, paddingVertical: 24, backgroundColor: colors.footer, marginHorizontal: -24, overflow: 'hidden' }, brand: { flexDirection: 'row', alignItems: 'center', gap: 7 }, logo: { width: 27, height: 27 }, name: { color: colors.white, fontSize: 22, fontFamily: 'serif', fontWeight: '800' }, text: { color: '#E0EDFC', fontSize: 12, textAlign: 'center' }, email: { color: colors.white, fontSize: 12, fontWeight: '700', textAlign: 'center', textDecorationLine: 'underline' } });
