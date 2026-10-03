import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Screen } from '../../components/Screen';
import { EmptyState, ErrorMessage, LoadingState } from '../../components/Feedback';
import { colors, shadow } from '../../constants/theme';
import { userDataService } from '../../services/userDataService';

export default function FavoritesScreen() {
  const [items, setItems] = useState([]); const [loading, setLoading] = useState(true); const [refreshing, setRefreshing] = useState(false); const [error, setError] = useState('');
  const load = useCallback(async (refresh = false) => { if (refresh) setRefreshing(true); else setLoading(true); try { setItems(await userDataService.getFavorites()); setError(''); } catch (nextError) { setError(nextError.message || 'Não foi possível carregar seus favoritos.'); } finally { setLoading(false); setRefreshing(false); } }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  function remove(item) { Alert.alert('Remover favorito?', item.nome, [{ text: 'Cancelar', style: 'cancel' }, { text: 'Remover', style: 'destructive', onPress: async () => { try { await userDataService.removeFavorite(item.id); load(true); } catch (nextError) { setError(nextError.message); } } }]); }
  if (loading) return <Screen><LoadingState label="Carregando favoritos..." /></Screen>;
  return <Screen><FlatList data={items} keyExtractor={(item) => item.id} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />} ListHeaderComponent={<View style={styles.header}><Text style={styles.title}>Favoritos</Text><Text style={styles.subtitle}>Seus cálculos e funções marcados para acesso rápido.</Text><ErrorMessage message={error} /></View>} ListEmptyComponent={<EmptyState title="Nada favoritado ainda" detail="Os itens favoritos do CEOS aparecerão nesta lista." />} renderItem={({ item }) => <View style={styles.item}><View style={styles.itemContent}><Text style={styles.itemTitle}>{item.nome}</Text><Text style={styles.detail}>{item.descricao || item.resourceType}</Text></View><Pressable onPress={() => remove(item)} accessibilityRole="button"><Text style={styles.remove}>Remover</Text></Pressable></View>} /></Screen>;
}
const styles = StyleSheet.create({ content: { padding: 20, flexGrow: 1, gap: 12 }, header: { gap: 8 }, title: { color: colors.text, fontSize: 26, fontWeight: '800' }, subtitle: { color: colors.muted, lineHeight: 20 }, item: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: colors.surface, padding: 14, borderRadius: 12, ...shadow }, itemContent: { flex: 1, gap: 4 }, itemTitle: { color: colors.text, fontWeight: '800' }, detail: { color: colors.muted }, remove: { color: colors.danger, fontWeight: '700' } });
