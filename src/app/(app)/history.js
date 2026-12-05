import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Screen } from '../../components/Screen';
import { EmptyState, ErrorMessage, LoadingState } from '../../components/Feedback';
import { PrimaryButton } from '../../components/PrimaryButton';
import { colors, shadow } from '../../constants/theme';
import { userDataService } from '../../services/userDataService';
import { historyTitle, historyValues } from '../../domain/historyLabel';
import { formatResult } from '../../domain/formatResult';

export default function HistoryScreen() {
  const [items, setItems] = useState([]); const [loading, setLoading] = useState(true); const [refreshing, setRefreshing] = useState(false); const [error, setError] = useState('');
  const load = useCallback(async (refresh = false) => { if (refresh) setRefreshing(true); else setLoading(true); setError(''); try { setItems(await userDataService.getHistory()); } catch (nextError) { setError(nextError.message || 'Não foi possível carregar o histórico.'); } finally { setLoading(false); setRefreshing(false); } }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  function remove(item) { Alert.alert('Remover cálculo?', 'Esta ação não pode ser desfeita.', [{ text: 'Cancelar', style: 'cancel' }, { text: 'Remover', style: 'destructive', onPress: async () => { try { await userDataService.removeHistory(item.id); load(true); } catch (nextError) { setError(nextError.message); } } }]); }
  function clearAll() { Alert.alert('Limpar histórico?', 'Todos os cálculos salvos serão removidos.', [{ text: 'Cancelar', style: 'cancel' }, { text: 'Limpar', style: 'destructive', onPress: async () => { try { await userDataService.clearHistory(); setItems([]); } catch (nextError) { setError(nextError.message); } } }]); }
  if (loading) return <Screen><LoadingState label="Carregando histórico..." /></Screen>;
  return <Screen><FlatList data={items} keyExtractor={(item) => item.id} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />} ListHeaderComponent={<View style={styles.header}><Text style={styles.title}>Histórico</Text><Text style={styles.subtitle}>Cálculos realizados enquanto você estava conectado.</Text>{items.length ? <PrimaryButton title="Limpar histórico" variant="outline" onPress={clearAll} style={styles.clear} /> : null}<ErrorMessage message={error} /></View>} ListEmptyComponent={<EmptyState title="Nenhum cálculo salvo" detail="Os resultados das calculadoras aparecerão aqui." />} renderItem={({ item }) => <View style={styles.item}><View style={styles.itemContent}><Text style={styles.itemTitle}>{historyTitle(item.tipo)}</Text><Text style={styles.values}>{historyValues(item.valores)}</Text><Text style={styles.result}>Resultado: {formatResult(item.resultado)}</Text></View><Pressable accessibilityRole="button" accessibilityLabel={`Remover do histórico: ${historyTitle(item.tipo)}`} onPress={() => remove(item)}><Text style={styles.remove}>Remover</Text></Pressable></View>} /></Screen>;
}
const styles = StyleSheet.create({ content: { padding: 20, flexGrow: 1, gap: 12 }, header: { gap: 8, marginBottom: 4 }, title: { color: colors.text, fontSize: 26, fontWeight: '800' }, subtitle: { color: colors.muted, lineHeight: 20 }, clear: { alignSelf: 'flex-start', marginTop: 4 }, item: { flexDirection: 'row', gap: 12, backgroundColor: colors.surface, padding: 14, borderRadius: 12, ...shadow }, itemContent: { flex: 1, gap: 4 }, itemTitle: { color: colors.text, fontWeight: '800' }, values: { color: colors.muted, fontSize: 13 }, result: { color: colors.text, lineHeight: 20 }, remove: { color: colors.danger, fontWeight: '700' } });
