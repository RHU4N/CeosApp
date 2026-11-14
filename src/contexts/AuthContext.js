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
  getSessionVersion,
  assertSessionVersion,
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
    setIsLoading(false);
    await clearSession();
  }, []);

  const restoreSession = useCallback(async () => {
    const version = setAccessToken(null);
    const current = () => getSessionVersion() === version;
    setIsLoading(true);
    try {
      const { accessToken, refreshToken } = await getTokens();
      if (!current()) return;
      if (!accessToken || !refreshToken) return;
      setAccessToken(accessToken, version);
      const restoreCachedUser = async () => {
        const storedUser = await getStoredUser();
        if (current() && storedUser) setUser(storedUser);
      };
      try {
        const currentUser = await authService.getMe();
        if (!current()) return;
        setUser(currentUser);
        await saveUser(currentUser, current);
      } catch (error) {
        if (!current()) return;
        if (error.status === 401) {
          try {
            const renewed = await authService.refresh(refreshToken);
            if (!current()) return;
            setAccessToken(renewed.accessToken, version);
            const currentUser = await authService.getMe();
            await saveSession({ ...renewed, user: currentUser }, current);
            if (current()) setUser(currentUser);
          } catch (refreshError) {
            if (!current()) return;
            if (refreshError?.status === 401) throw refreshError;
            await restoreCachedUser();
          }
          return;
        }

        await restoreCachedUser();
      }
    } catch (error) {
      if (!current() || error?.status !== 401) return;
      await reset();
    } finally {
      if (current()) setIsLoading(false);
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
    setRefreshHandler(async ({ sessionVersion: version = getSessionVersion() } = {}) => {
      const current = () => getSessionVersion() === version;
      assertSessionVersion(version);
      const { refreshToken } = await getTokens();
      assertSessionVersion(version);
      if (!refreshToken)
        throw new ApiError("Sessão expirada.", 401, "INVALID_REFRESH_TOKEN");
      const renewed = await authService.refresh(refreshToken);
      assertSessionVersion(version);
      if (!renewed?.accessToken || !renewed?.refreshToken)
        throw new ApiError("Resposta de renovação inválida.", 503);
      const currentUser = renewed.user || (await getStoredUser());
      assertSessionVersion(version);
      await saveSession({ ...renewed, user: currentUser }, current);
      assertSessionVersion(version);
      setAccessToken(renewed.accessToken, version);
    });
    return () => setRefreshHandler(null);
  }, []);

  const login = useCallback(async (email, senha) => {
    const version = setAccessToken(null);
    const current = () => getSessionVersion() === version;
    setUser(null);
    setIsLoading(false);
    await clearSession();
    assertSessionVersion(version);
    const session = await authService.login(email.trim(), senha);
    assertSessionVersion(version);
    if (!session?.accessToken || !session?.refreshToken || !session?.user) {
      throw new Error("A API não retornou a sessão móvel esperada.");
    }
    await saveSession(session, current);
    assertSessionVersion(version);
    setAccessToken(session.accessToken, version);
    setUser(session.user);
  }, []);

  const logout = useCallback(async () => {
    // Dispatch with the old bearer, then immediately invalidate local work.
    const completion = authService.logout().catch(() => {});
    await reset();
    await completion;
  }, [reset]);

  const updateUser = useCallback(async (nextUser) => {
    const version = getSessionVersion();
    await saveUser(nextUser, () => getSessionVersion() === version);
    if (getSessionVersion() === version) setUser(nextUser);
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
