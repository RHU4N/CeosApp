import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAuth } from './AuthContext';
import { userDataService } from '../services/userDataService';

const FavoritesContext = createContext(null);

export function FavoritesProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id || user?._id || null;
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const requestSeq = useRef(0);
  const activeUserRef = useRef(userId);

  const refreshFavorites = useCallback(async ({ silent = false } = {}) => {
    const targetUser = activeUserRef.current;
    if (!targetUser) {
      setFavorites([]);
      setError('');
      setLoading(false);
      return [];
    }

    const seq = ++requestSeq.current;
    if (!silent) setLoading(true);
    setError('');
    try {
      const list = await userDataService.getFavorites();
      if (seq === requestSeq.current && activeUserRef.current === targetUser) {
        setFavorites(Array.isArray(list) ? list : []);
      }
      return Array.isArray(list) ? list : [];
    } catch (nextError) {
      if (seq === requestSeq.current && activeUserRef.current === targetUser) {
        setError(nextError?.message || 'Não foi possível carregar os favoritos.');
      }
      throw nextError;
    } finally {
      if (seq === requestSeq.current && activeUserRef.current === targetUser) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    activeUserRef.current = userId;
    requestSeq.current += 1;

    Promise.resolve()
      .then(() => {
        if (activeUserRef.current !== userId) return;
        if (!userId) {
          setFavorites([]);
          setError('');
          setLoading(false);
          return;
        }
        return refreshFavorites();
      })
      .catch(() => {});
  }, [userId, refreshFavorites]);

  const getFavorite = useCallback(
    (resourceId, resourceType) => {
      if (!resourceId) return null;
      const targetId = String(resourceId);
      return (
        favorites.find(
          (item) =>
            String(item.resourceId) === targetId &&
            (!resourceType || item.resourceType === resourceType),
        ) || null
      );
    },
    [favorites],
  );

  const isFavorited = useCallback(
    (resourceId, resourceType) => Boolean(getFavorite(resourceId, resourceType)),
    [getFavorite],
  );

  const removeFavoriteById = useCallback(
    async (id) => {
      if (!activeUserRef.current || !id) return;
      setError('');
      try {
        await userDataService.removeFavorite(id);
        setFavorites((prev) => prev.filter((item) => item.id !== String(id)));
      } catch (nextError) {
        if (nextError?.status === 404) {
          await refreshFavorites({ silent: true }).catch(() => {});
          return;
        }
        setError(nextError?.message || 'Não foi possível remover o favorito.');
        throw nextError;
      }
    },
    [refreshFavorites],
  );

  const toggleFavorite = useCallback(
    async (payload) => {
      if (!activeUserRef.current) {
        return { ok: false, requiresAuth: true, favorited: false };
      }

      setError('');
      const existing = getFavorite(payload?.resourceId, payload?.resourceType);
      if (existing) {
        await removeFavoriteById(existing.id);
        return { ok: true, favorited: false };
      }

      try {
        const created = await userDataService.addFavorite(payload);
        if (created) {
          setFavorites((prev) => [
            created,
            ...prev.filter((item) => item.id !== created.id),
          ]);
        }
        return { ok: true, favorited: true, item: created };
      } catch (nextError) {
        if (nextError?.status === 409) {
          const list = await refreshFavorites({ silent: true });
          const synced = list.find(
            (item) =>
              String(item.resourceId) === String(payload?.resourceId) &&
              (!payload?.resourceType || item.resourceType === payload.resourceType),
          );
          return { ok: true, favorited: Boolean(synced), duplicated: true, item: synced || null };
        }
        setError(nextError?.message || 'Não foi possível salvar o favorito.');
        throw nextError;
      }
    },
    [getFavorite, removeFavoriteById, refreshFavorites],
  );

  const visibleFavorites = useMemo(
    () => (userId ? favorites : []),
    [userId, favorites],
  );

  const value = useMemo(
    () => ({
      favorites: visibleFavorites,
      loading: userId ? loading : false,
      error: userId ? error : '',
      refreshFavorites,
      isFavorited,
      getFavorite,
      toggleFavorite,
      removeFavoriteById,
    }),
    [
      userId,
      visibleFavorites,
      loading,
      error,
      refreshFavorites,
      isFavorited,
      getFavorite,
      toggleFavorite,
      removeFavoriteById,
    ],
  );

  return (
    <FavoritesContext.Provider value={value}>
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites() {
  const context = useContext(FavoritesContext);
  if (!context) {
    throw new Error('useFavorites deve ser usado dentro de FavoritesProvider.');
  }
  return context;
}
