import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '../../components/Screen';
import { PrimaryButton } from '../../components/PrimaryButton';
import { colors, shadow } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';

const areas = [{ title: 'Matemática', detail: 'Funções, análise combinatória e cálculos financeiros.', color: colors.math, path: '/(app)/calculators' }, { title: 'Física', detail: 'Cinemática, dinâmica e energia estarão disponíveis na próxima evolução.', color: colors.physics }, { title: 'Química', detail: 'Soluções e demais calculadoras serão incorporadas à base mobile.', color: colors.chemistry }];

export default function HomeScreen() {
  const { user } = useAuth(); const router = useRouter();
  return <Screen><ScrollView contentContainerStyle={styles.content}><View><Text style={styles.greeting}>Olá{user?.nome ? `, ${user.nome.split(' ')[0]}` : ''}!</Text><Text style={styles.subtitle}>Escolha uma área e continue aprendendo.</Text></View><View style={styles.banner}><Text style={styles.bannerTitle}>Estude do seu jeito</Text><Text style={styles.bannerText}>Ferramentas objetivas para resolver, revisar e salvar seus cálculos.</Text><PrimaryButton title="Abrir calculadoras" onPress={() => router.push('/(app)/calculators')} style={styles.bannerButton} /></View><Text style={styles.sectionTitle}>Conheça as ferramentas</Text><View style={styles.areas}>{areas.map((area) => <View key={area.title} style={[styles.area, { borderLeftColor: area.color }]}><Text style={styles.areaTitle}>{area.title}</Text><Text style={styles.areaDetail}>{area.detail}</Text>{area.path ? <PrimaryButton title="Explorar" variant="outline" onPress={() => router.push(area.path)} /> : <Text style={[styles.soon, { color: area.color }]}>Em preparação</Text>}</View>)}</View></ScrollView></Screen>;
}
const styles = StyleSheet.create({ content: { padding: 20, gap: 22 }, greeting: { color: colors.text, fontSize: 26, fontWeight: '800' }, subtitle: { color: colors.muted, marginTop: 5, fontSize: 16 }, banner: { backgroundColor: colors.primary, padding: 20, borderRadius: 18, gap: 10, ...shadow }, bannerTitle: { color: '#FFF', fontSize: 21, fontWeight: '800' }, bannerText: { color: '#DBEAFE', lineHeight: 21 }, bannerButton: { backgroundColor: '#FFF', alignSelf: 'flex-start', marginTop: 4 }, sectionTitle: { color: colors.text, fontSize: 18, fontWeight: '800' }, areas: { gap: 12 }, area: { gap: 10, backgroundColor: colors.surface, borderLeftWidth: 5, borderRadius: 12, padding: 16, ...shadow }, areaTitle: { color: colors.text, fontSize: 18, fontWeight: '800' }, areaDetail: { color: colors.muted, lineHeight: 20 }, soon: { fontWeight: '700', marginTop: 2 } });
