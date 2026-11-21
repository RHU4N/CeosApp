import { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen } from '../../components/Screen';
import {
  EmptyState,
  ErrorMessage,
  LoadingState,
} from '../../components/Feedback';
import { getCalculatorByResourceId } from '../../constants/calculatorCatalog';
import { colors, shadow } from '../../constants/theme';
import { useFavorites } from '../../contexts/FavoritesContext';

const RESOURCE_LABELS = {
  calculation: 'Calculadora',
  'custom-function': 'Função personalizada',
  'iot-device': 'Dispositivo IoT',
};

export default function FavoritesScreen() {
  const router = useRouter();
  const {
    favorites,
    loading,
    error,
    refreshFavorites,
    removeFavoriteById,
  } = useFavorites();
  const [refreshing, setRefreshing] = useState(false);
  const [localError, setLocalError] = useState('');

  const refreshList = useCallback(
    async (manual = false) => {
      if (manual) setRefreshing(true);
      setLocalError('');
      try {
        await refreshFavorites({ silent: manual || favorites.length > 0 });
      } catch (nextError) {
        setLocalError(
          nextError?.message || 'Não foi possível carregar seus favoritos.',
        );
      } finally {
        if (manual) setRefreshing(false);
      }
    },
    [refreshFavorites, favorites.length],
  );

  useFocusEffect(
    useCallback(() => {
      refreshFavorites({ silent: favorites.length > 0 }).catch(() => {});
    }, [refreshFavorites, favorites.length]),
  );

  function openFavorite(item) {
    if (item.resourceType === 'calculation') {
      const calc = getCalculatorByResourceId(item.resourceId);
      if (calc?.route) {
        router.push(calc.route);
        return;
      }
      Alert.alert(
        'Calculadora não encontrada',
        'Não foi possível localizar esta calculadora no catálogo atual.',
      );
      return;
    }

    if (item.resourceType === 'custom-function') {
      router.push({
        pathname: '/(app)/custom-functions',
        params: { id: item.resourceId },
      });
      return;
    }

    if (item.resourceType === 'iot-device') {
      router.push('/(app)/iot');
      return;
    }

    Alert.alert('Recurso não suportado', 'Não há rota configurada para este item.');
  }

  function remove(item) {
    Alert.alert('Remover favorito?', item.nome, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: async () => {
          try {
            setLocalError('');
            await removeFavoriteById(item.id);
          } catch (nextError) {
            setLocalError(
              nextError?.message || 'Não foi possível remover o favorito.',
            );
          }
        },
      },
    ]);
  }

  if (loading && !favorites.length) {
    return (
      <Screen>
        <LoadingState label="Carregando favoritos..." />
      </Screen>
    );
  }

  return (
    <Screen>
      <FlatList
        data={favorites}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => refreshList(true)}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.title}>Favoritos</Text>
            <Text style={styles.subtitle}>
              Seus cálculos, funções personalizadas e dispositivos marcados para
              acesso rápido.
            </Text>
            <ErrorMessage message={localError || error} />
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            title="Nada favoritado ainda"
            detail="Toque em ★ Favoritar em qualquer calculadora ou função personalizada para salvá-la aqui."
          />
        }
        renderItem={({ item }) => (
          <View style={styles.item}>
            <View style={styles.itemContent}>
              <View style={styles.badgeRow}>
                <Text style={styles.typeBadge}>
                  {RESOURCE_LABELS[item.resourceType] || item.resourceType}
                </Text>
              </View>
              <Text style={styles.itemTitle}>{item.nome}</Text>
              {item.descricao ? (
                <Text style={styles.detail}>{item.descricao}</Text>
              ) : null}
            </View>
            <View style={styles.actions}>
              <Pressable
                onPress={() => openFavorite(item)}
                accessibilityRole="button"
                accessibilityLabel={`Abrir ${item.nome}`}
                style={styles.openBtn}
              >
                <Text style={styles.openText}>Abrir</Text>
              </Pressable>
              <Pressable
                onPress={() => remove(item)}
                accessibilityRole="button"
                accessibilityLabel={`Remover ${item.nome} dos favoritos`}
                style={styles.removeBtn}
              >
                <Text style={styles.remove}>Remover</Text>
              </Pressable>
            </View>
          </View>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, flexGrow: 1, gap: 12 },
  header: { gap: 8 },
  title: { color: colors.text, fontSize: 26, fontWeight: '800' },
  subtitle: { color: colors.muted, lineHeight: 20 },
  item: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: 14,
    borderRadius: 12,
    ...shadow,
  },
  itemContent: { flex: 1, gap: 4 },
  badgeRow: { flexDirection: 'row' },
  typeBadge: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primaryDark,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
  itemTitle: { color: colors.text, fontWeight: '800', fontSize: 16 },
  detail: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  actions: { gap: 8, alignItems: 'flex-end' },
  openBtn: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  openText: { color: colors.primaryDark, fontWeight: '800', fontSize: 13 },
  removeBtn: { paddingHorizontal: 6, paddingVertical: 4 },
  remove: { color: colors.danger, fontWeight: '700', fontSize: 13 },
});
