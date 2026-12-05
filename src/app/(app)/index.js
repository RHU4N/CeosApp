import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen } from '../../components/Screen';
import { CeosFooter } from '../../components/CeosFooter';
import { AppIcon } from '../../components/AppIcon';
import { AccountShortcuts } from '../../components/AccountShortcuts';
import { colors, shadow } from '../../constants/theme';
import { areas } from '../../constants/calculatorCatalog';

export default function HomeScreen() {
  const router = useRouter();
  const subjectIcon = { matematica: 'math', fisica: 'physics', quimica: 'chemistry' };
  function openArea(area) { router.push({ pathname: '/(app)/calculators', params: { area: area.key } }); }
  return <Screen><ScrollView contentContainerStyle={styles.content}>
    <LinearGradient colors={['#FFFF01', '#FF8C00']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.banner}><Text style={styles.bannerTitle}>Torne-se Premium! Veja nossos planos</Text><Pressable accessibilityRole="button" accessibilityLabel="Saiba mais sobre os planos" onPress={() => Alert.alert('Planos', 'Os planos estarão disponíveis em breve.')} style={styles.bannerButton}><Text style={styles.bannerButtonText}>Saiba Mais</Text></Pressable></LinearGradient>
    <AccountShortcuts />
    <View style={styles.hero}><View style={styles.intro}><Text style={styles.heroTitle}>Descubra mais sobre{`\n`}<Text style={styles.math}>Matemática</Text>, <Text style={styles.physics}>Física</Text> e{`\n`}<Text style={styles.chemistry}>Química</Text> com <Text style={styles.ceos}>Céos</Text></Text><Text style={styles.description}>Facilitamos seus estudos de Física, Química e Matemática com uma ampla coleção de fórmulas e ferramentas interativas para cálculos rápidos e precisos. Seja para resolver exercícios, revisar conceitos ou aprofundar seu conhecimento, o Céos oferece uma experiência intuitiva e prática.</Text></View>
      <View style={styles.tools}><Text style={styles.toolsTitle}>Conheça nossas ferramentas</Text>{areas.map((area) => <Pressable key={area.key} accessibilityRole="button" onPress={() => openArea(area)} style={({ pressed }) => [styles.tool, { borderColor: area.color }, pressed && styles.pressed]}><AppIcon name={subjectIcon[area.key]} color={area.color} size={25} /><Text style={[styles.toolText, { color: area.color }]}>{area.title}</Text></Pressable>)}</View>
    </View>
    <LinearGradient colors={[colors.chemistry, colors.physics]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.about}><Text style={styles.aboutTitle}>Sobre Nós</Text><Text style={styles.aboutText}>Somos um grupo de estudantes apaixonados por ciência, tecnologia e educação, unidos pelo objetivo de facilitar o acesso ao conhecimento. No Céos, acreditamos que aprender deve ser uma experiência acessível, clara e prática para todos.</Text><Text style={styles.aboutText}>Desenvolvemos uma plataforma intuitiva, repleta de ferramentas interativas e conteúdos organizados, para tornar o aprendizado mais dinâmico e envolvente. Aqui, você pode resolver exercícios, revisar conceitos e aprofundar seus estudos.</Text><Text style={styles.aboutText}>Explore, aprenda e simplifique seus cálculos conosco!</Text></LinearGradient>
    <CeosFooter />
  </ScrollView></Screen>;
}
const styles = StyleSheet.create({
  content: { flexGrow: 1, padding: 20, paddingTop: 0, paddingBottom: 0, gap: 24 }, banner: { marginHorizontal: -20, paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 4, borderBottomColor: colors.math, alignItems: 'center', gap: 10, ...shadow }, bannerTitle: { color: colors.white, fontSize: 16, fontWeight: '800', textAlign: 'center' }, bannerButton: { backgroundColor: colors.white, borderRadius: 22, paddingHorizontal: 20, minHeight: 36, justifyContent: 'center' }, bannerButtonText: { color: colors.chemistry, fontWeight: '800' }, hero: { gap: 24 }, intro: { gap: 14 }, heroTitle: { color: colors.text, fontSize: 27, lineHeight: 35, fontWeight: '800' }, math: { color: colors.math }, physics: { color: colors.physics }, chemistry: { color: colors.chemistry }, ceos: { color: colors.nav }, description: { color: colors.textSecondary, fontSize: 16, lineHeight: 24 }, tools: { alignItems: 'center', gap: 12 }, toolsTitle: { color: colors.text, fontSize: 19, fontWeight: '800', marginBottom: 2 }, tool: { width: '100%', maxWidth: 300, minHeight: 55, borderWidth: 3, borderRadius: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: colors.white }, toolText: { fontSize: 18, fontWeight: '800' }, about: { borderRadius: 15, padding: 26, gap: 14, ...shadow }, aboutTitle: { color: colors.white, fontSize: 31, fontWeight: '800', textAlign: 'center' }, aboutText: { color: colors.white, lineHeight: 23, textAlign: 'left' }, pressed: { opacity: 0.75, transform: [{ scale: 0.99 }] },
});
