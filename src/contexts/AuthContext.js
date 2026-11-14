import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  ApiError,
  setAccessToken,
  setUnauthorizedHandler,
  setRefreshHandler,
} from "../services/apiClient";
import { authService } from "../services/authService";
import {
  clearSession,
  getStoredUser,
  getTokens,
  saveSession,
  saveUser,
} from "../services/storageService";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const reset = useCallback(async () => {
    setAccessToken(null);
    setUser(null);
    await clearSession();
  }, []);

  const restoreSession = useCallback(async () => {
    setIsLoading(true);
    try {
      const { accessToken, refreshToken } = await getTokens();
      if (!accessToken || !refreshToken) return;
      setAccessToken(accessToken);
      const restoreCachedUser = async () => {
        const storedUser = await getStoredUser();
        if (storedUser) setUser(storedUser);
      };
      try {
        const currentUser = await authService.getMe();
        setUser(currentUser);
        await saveUser(currentUser);
      } catch (error) {
        if (error.status === 401) {
          try {
            const renewed = await authService.refresh(refreshToken);
            setAccessToken(renewed.accessToken);
            const currentUser = await authService.getMe();
            setUser(currentUser);
            await saveSession({ ...renewed, user: currentUser });
          } catch (refreshError) {
            if (refreshError?.status === 401) throw refreshError;
            await restoreCachedUser();
          }
          return;
        }

        await restoreCachedUser();
      }
    } catch (error) {
      if (error?.status !== 401) return;
      await reset();
    } finally {
      setIsLoading(false);
    }
  }, [reset]);

  useEffect(() => {
    let mounted = true;
    Promise.resolve().then(() => mounted && restoreSession());
    return () => {
      mounted = false;
    };
  }, [restoreSession]);
  useEffect(() => {
    setUnauthorizedHandler(() => reset());
    return () => setUnauthorizedHandler(null);
  }, [reset]);
  useEffect(() => {
    setRefreshHandler(async () => {
      const { refreshToken } = await getTokens();
      if (!refreshToken)
        throw new ApiError("Sessão expirada.", 401, "INVALID_REFRESH_TOKEN");
      const renewed = await authService.refresh(refreshToken);
      if (!renewed?.accessToken || !renewed?.refreshToken)
        throw new ApiError("Resposta de renovação inválida.", 503);
      const currentUser = renewed.user || (await getStoredUser());
      await saveSession({ ...renewed, user: currentUser });
      setAccessToken(renewed.accessToken);
    });
    return () => setRefreshHandler(null);
  }, []);

  const login = useCallback(async (email, senha) => {
    const session = await authService.login(email.trim(), senha);
    if (!session?.accessToken || !session?.refreshToken || !session?.user) {
      throw new Error("A API não retornou a sessão móvel esperada.");
    }
    setAccessToken(session.accessToken);
    setUser(session.user);
    await saveSession(session);
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch (_error) {
      /* sessão local deve sempre ser removida */
    }
    await reset();
  }, [reset]);

  const updateUser = useCallback(async (nextUser) => {
    setUser(nextUser);
    await saveUser(nextUser);
  }, []);

  const value = useMemo(
    () => ({ user, isLoading, login, logout, updateUser }),
    [user, isLoading, login, logout, updateUser],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context)
    throw new Error("useAuth deve ser usado dentro de AuthProvider.");
  return context;
}
