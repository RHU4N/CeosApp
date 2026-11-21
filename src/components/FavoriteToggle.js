import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '../constants/theme';
import { useAuth } from '../contexts/AuthContext';
import { useFavorites } from '../contexts/FavoritesContext';

export function FavoriteToggle({
  resourceId,
  resourceType = 'calculation',
  nome,
  descricao,
  metadata,
  theme = { color: colors.primary, soft: colors.primarySoft, dark: colors.primaryDark },
  compact = false,
  style,
}) {
  const router = useRouter();
  const { user } = useAuth();
  const { isFavorited, toggleFavorite } = useFavorites();
  const [busy, setBusy] = useState(false);

  if (!resourceId) return null;

  const favorited = Boolean(user && isFavorited(resourceId, resourceType));

  async function handlePress() {
    if (busy) return;
    if (!user) {
      Alert.alert(
        'Entre na sua conta',
        'Faça login para favoritar calculadoras e funções personalizadas.',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Entrar', onPress: () => router.push('/login') },
        ],
      );
      return;
    }

    setBusy(true);
    try {
      await toggleFavorite({
        resourceId: String(resourceId),
        resourceType,
        nome,
        ...(descricao ? { descricao } : {}),
        ...(metadata ? { metadata } : {}),
      });
    } catch (error) {
      Alert.alert('Favoritos', error?.message || 'Não foi possível atualizar este favorito.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={favorited ? `Remover ${nome} dos favoritos` : `Favoritar ${nome}`}
      accessibilityState={{ selected: favorited, busy }}
      disabled={busy}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.button,
        compact && styles.compact,
        {
          borderColor: favorited ? theme.color : colors.border,
          backgroundColor: favorited ? theme.soft : colors.surface,
        },
        pressed && !busy && styles.pressed,
        busy && styles.busy,
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator size="small" color={theme.color} />
      ) : (
        <Text
          style={[
            styles.label,
            compact && styles.compactLabel,
            { color: favorited ? theme.dark : colors.text },
          ]}
        >
          {favorited ? '★ Favoritado' : '☆ Favoritar'}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'center',
    minHeight: 40,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: {
    minHeight: 34,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '800',
  },
  compactLabel: {
    fontSize: 12,
  },
  pressed: { opacity: 0.78 },
  busy: { opacity: 0.65 },
});
