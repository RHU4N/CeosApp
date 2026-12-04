import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Screen } from '../components/Screen';
import { CeosHeader } from '../components/CeosHeader';
import { CeosFooter } from '../components/CeosFooter';
import { colors, shadow } from '../constants/theme';

const questions = [
  ['Não estou conseguindo fazer o cálculo, o que fazer?', 'Verifique se os dados foram inseridos corretamente. Se o problema persistir, entre em contato com o suporte técnico através do e-mail: ceoscalculadora.suporte@gmail.com.'],
  ['Esqueci minha senha, como posso recuperá-la?', 'Para recuperar sua senha, clique em “Esqueci minha senha” na tela de login. Você receberá um e-mail com instruções para redefinir sua senha.'],
  ['Esqueci meu login, como posso recuperá-lo?', 'Não é possível recuperar o login, mas você pode criar uma nova conta com um novo e-mail. Caso tenha dúvidas, contate o suporte técnico.'],
  ['Está dando erro de conexão, o que fazer?', 'Verifique sua conexão com a internet e tente novamente. Se o problema persistir, entre em contato com o suporte técnico.'],
  ['O que muda do plano gratuito para o pago?', 'O plano gratuito oferece acesso limitado a algumas funcionalidades. O plano pago oferece acesso completo, suporte prioritário e atualizações exclusivas.'],
];

export default function FaqScreen() {
  const [open, setOpen] = useState(0);
  return <Screen><CeosHeader back /><ScrollView contentContainerStyle={styles.content}><View style={styles.breadcrumb}><Text style={styles.link}>Céos</Text><Text style={styles.separator}>›</Text><Text style={styles.current}>FAQ</Text></View><Text style={styles.title}>FAQ</Text><View style={styles.list}>{questions.map(([question, answer], index) => <View key={question} style={styles.item}><Pressable accessibilityRole="button" accessibilityLabel={question} accessibilityState={{ expanded: open === index }} onPress={() => setOpen(open === index ? -1 : index)} style={styles.question}><Text style={styles.questionText}>{question}</Text><Text style={styles.symbol}>{open === index ? '−' : '+'}</Text></Pressable>{open === index ? <Text style={styles.answer}>{answer}</Text> : null}</View>)}</View><CeosFooter /></ScrollView></Screen>;
}
const styles = StyleSheet.create({ content: { flexGrow: 1, padding: 20, paddingBottom: 0, gap: 16 }, breadcrumb: { flexDirection: 'row', justifyContent: 'center', gap: 7 }, link: { color: colors.chemistry, fontSize: 13, fontWeight: '700' }, separator: { color: colors.muted }, current: { color: colors.muted, fontSize: 13 }, title: { color: colors.text, fontSize: 30, fontWeight: '800', textAlign: 'center' }, list: { gap: 10 }, item: { overflow: 'hidden', borderRadius: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, ...shadow }, question: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, padding: 16 }, questionText: { color: colors.text, fontSize: 16, fontWeight: '700', lineHeight: 22, flex: 1 }, symbol: { color: colors.chemistry, fontSize: 24, fontWeight: '500' }, answer: { color: colors.textSecondary, lineHeight: 22, paddingHorizontal: 16, paddingBottom: 16, borderTopWidth: 1, borderTopColor: colors.border } });
