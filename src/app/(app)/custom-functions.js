import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Screen } from '../../components/Screen';
import { EmptyState, ErrorMessage, LoadingState } from '../../components/Feedback';
import { colors, shadow } from '../../constants/theme';
import { userDataService } from '../../services/userDataService';

export default function CustomFunctionsScreen() {
  const [items, setItems] = useState([]); const [loading, setLoading] = useState(true); const [refreshing, setRefreshing] = useState(false); const [error, setError] = useState('');
  const load = useCallback(async (refresh = false) => { if (refresh) setRefreshing(true); else setLoading(true); try { setItems(await userDataService.getCustomFunctions()); setError(''); } catch (nextError) { setError(nextError.message || 'Não foi possível carregar as funções.'); } finally { setLoading(false); setRefreshing(false); } }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  function remove(item) { Alert.alert('Excluir função?', item.nome, [{ text: 'Cancelar', style: 'cancel' }, { text: 'Excluir', style: 'destructive', onPress: async () => { try { await userDataService.removeCustomFunction(item.id); load(true); } catch (nextError) { setError(nextError.message); } } }]); }
  if (loading) return <Screen><LoadingState label="Carregando funções..." /></Screen>;
  return <Screen><FlatList data={items} keyExtractor={(item) => item.id} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />} ListHeaderComponent={<View style={styles.header}><Text style={styles.title}>Funções personalizadas</Text><Text style={styles.subtitle}>A lista vem diretamente da API CEOS e está preparada para edição em uma próxima story.</Text><ErrorMessage message={error} /></View>} ListEmptyComponent={<EmptyState title="Nenhuma função criada" detail="Suas funções personalizadas ficarão disponíveis aqui." />} renderItem={({ item }) => <View style={styles.item}><View style={styles.itemContent}><Text style={styles.itemTitle}>{item.nome}</Text><Text style={styles.formula}>{item.formula}</Text><Text style={styles.category}>{item.categoria}</Text></View><Pressable onPress={() => remove(item)} accessibilityRole="button"><Text style={styles.remove}>Excluir</Text></Pressable></View>} /></Screen>;
}
const styles = StyleSheet.create({ content: { padding: 20, flexGrow: 1, gap: 12 }, header: { gap: 8 }, title: { color: colors.text, fontSize: 25, fontWeight: '800' }, subtitle: { color: colors.muted, lineHeight: 20 }, item: { flexDirection: 'row', gap: 12, backgroundColor: colors.surface, padding: 14, borderRadius: 12, ...shadow }, itemContent: { flex: 1, gap: 4 }, itemTitle: { color: colors.text, fontWeight: '800' }, formula: { color: colors.text, lineHeight: 20 }, category: { color: colors.muted, fontSize: 13, textTransform: 'capitalize' }, remove: { color: colors.danger, fontWeight: '700' } });
