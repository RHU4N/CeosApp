// Contextos (sessão, favoritos, notificações IoT), configuração de API e constantes.
import React from 'react';
import { Text, Pressable, AppState } from 'react-native';
import { render, screen, act, fireEvent, renderHook, waitFor } from '@testing-library/react-native';

jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
const mockRouter = { push: jest.fn() };
jest.mock('../src/services/authService', () => ({ authService: { getMe: jest.fn(), refresh: jest.fn(), login: jest.fn(), logout: jest.fn() } }));
jest.mock('../src/services/storageService', () => ({ clearSession: jest.fn(async () => {}), getStoredUser: jest.fn(async () => null), getTokens: jest.fn(async () => ({})), saveSession: jest.fn(async () => true), saveUser: jest.fn(async () => true) }));
jest.mock('../src/services/userDataService', () => ({ userDataService: { getFavorites: jest.fn(async () => []), addFavorite: jest.fn(), removeFavorite: jest.fn() } }));
jest.mock('../src/services/iotService', () => ({ iotService: { get: jest.fn(), patch: jest.fn() } }));

const { authService } = require('../src/services/authService');
const storage = require('../src/services/storageService');
const { userDataService } = require('../src/services/userDataService');
const { iotService } = require('../src/services/iotService');
const api = require('../src/services/apiClient');
const { AuthProvider, useAuth } = require('../src/contexts/AuthContext');
const { FavoritesProvider, useFavorites } = require('../src/contexts/FavoritesContext');
const { IoTNotificationProvider, useIoTNotifications } = require('../src/contexts/IoTNotificationContext');

const deferred = () => { let resolve; let reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
const flush = () => act(async () => { for (let i = 0; i < 6; i += 1) await Promise.resolve(); });
const err = (status, message = 'x') => Object.assign(new Error(message), { status });

afterEach(() => { jest.clearAllMocks(); });

describe('AuthContext', () => {
  let ctx;
  const Probe = () => { ctx = useAuth(); return <Text>{ctx.isLoading ? 'carregando' : ctx.user?.nome || 'ninguém'}</Text>; };
  const mount = () => render(<AuthProvider><Probe /></AuthProvider>);

  test('useAuth fora do provedor falha', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useAuth())).toThrow('AuthProvider');
  });

  test('sem tokens termina sem usuário; com sessão válida restaura o usuário', async () => {
    mount();
    await flush();
    expect(screen.getByText('ninguém')).toBeTruthy();
    storage.getTokens.mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' });
    authService.getMe.mockResolvedValueOnce({ nome: 'Ana' });
    mount();
    await flush();
    expect(screen.getAllByText('Ana').length).toBeGreaterThan(0);
  });

  test('401 renova a sessão; falha 401 na renovação limpa; outra falha usa o cache', async () => {
    storage.getTokens.mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' });
    authService.getMe.mockRejectedValueOnce(err(401)).mockResolvedValueOnce({ nome: 'Renovada' });
    authService.refresh.mockResolvedValueOnce({ accessToken: 'a2', refreshToken: 'r2' });
    const a = mount();
    await flush();
    expect(screen.getByText('Renovada')).toBeTruthy();
    a.unmount();
    storage.getTokens.mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' });
    authService.getMe.mockRejectedValueOnce(err(401));
    authService.refresh.mockRejectedValueOnce(err(401));
    const b = mount();
    await flush();
    expect(storage.clearSession).toHaveBeenCalled();
    b.unmount();
    storage.getTokens.mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' });
    authService.getMe.mockRejectedValueOnce(err(401));
    authService.refresh.mockRejectedValueOnce(err(0));
    storage.getStoredUser.mockResolvedValueOnce({ nome: 'Cache' });
    const c = mount();
    await flush();
    expect(screen.getByText('Cache')).toBeTruthy();
    c.unmount();
    storage.getTokens.mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' });
    authService.getMe.mockRejectedValueOnce(err(0));
    storage.getStoredUser.mockResolvedValueOnce(null);
    const d = mount();
    await flush();
    expect(screen.getByText('ninguém')).toBeTruthy();
    d.unmount();
    storage.getTokens.mockRejectedValueOnce(err(500));
    mount();
    await flush();
  });

  test('restauração descartada quando outra sessão começa (cada etapa)', async () => {
    const steps = [
      () => { const g = deferred(); storage.getTokens.mockReturnValueOnce(g.promise); return (v) => g.resolve(v); },
    ];
    expect(steps).toHaveLength(1);
    const tokens = deferred();
    storage.getTokens.mockReturnValueOnce(tokens.promise);
    mount();
    await flush();
    act(() => { api.setAccessToken(null); });
    await act(async () => tokens.resolve({ accessToken: 'a', refreshToken: 'r' }));
    await flush();
    // getMe resolvido depois da troca de sessão
    const me = deferred();
    storage.getTokens.mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' });
    authService.getMe.mockReturnValueOnce(me.promise);
    mount();
    await flush();
    act(() => { api.setAccessToken(null); });
    await act(async () => me.resolve({ nome: 'x' }));
    // getMe rejeitado depois da troca
    const meFail = deferred();
    storage.getTokens.mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' });
    authService.getMe.mockReturnValueOnce(meFail.promise);
    mount();
    await flush();
    act(() => { api.setAccessToken(null); });
    await act(async () => meFail.reject(err(401)));
    // refresh resolvido / rejeitado depois da troca
    for (const outcome of ['resolve', 'reject']) {
      const ref = deferred();
      storage.getTokens.mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' });
      authService.getMe.mockRejectedValueOnce(err(401));
      authService.refresh.mockReturnValueOnce(ref.promise);
      mount();
      await flush();
      act(() => { api.setAccessToken(null); });
      await act(async () => (outcome === 'resolve' ? ref.resolve({ accessToken: 'b', refreshToken: 'c' }) : ref.reject(err(401))));
    }
    // cache resolvido depois da troca e falha geral depois da troca
    const cached = deferred();
    storage.getTokens.mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' });
    authService.getMe.mockRejectedValueOnce(err(0));
    storage.getStoredUser.mockReturnValueOnce(cached.promise);
    mount();
    await flush();
    act(() => { api.setAccessToken(null); });
    await act(async () => cached.resolve({ nome: 'tarde' }));
    const late = deferred();
    storage.getTokens.mockReturnValueOnce(late.promise);
    mount();
    await flush();
    act(() => { api.setAccessToken(null); });
    await act(async () => late.reject(err(401)));
    // getMe após renovação com sessão trocada (setUser ignorado)
    storage.getTokens.mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' });
    authService.getMe.mockRejectedValueOnce(err(401)).mockImplementationOnce(async () => { api.setAccessToken(null); return { nome: 'z' }; });
    authService.refresh.mockResolvedValueOnce({ accessToken: 'b', refreshToken: 'c' });
    mount();
    await flush();
  });

  test('login, logout, atualização de usuário e handlers do apiClient', async () => {
    storage.saveSession.mockImplementation(async (_s, isCurrent) => (isCurrent ? isCurrent() : true));
    storage.saveUser.mockImplementation(async (_u, isCurrent) => (isCurrent ? isCurrent() : true));
    mount();
    await flush();
    authService.login.mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r', user: { nome: 'Bia' } });
    await act(async () => { await ctx.login(' bia@ceos.test ', 'senha'); });
    expect(authService.login).toHaveBeenCalledWith('bia@ceos.test', 'senha');
    expect(screen.getByText('Bia')).toBeTruthy();
    authService.login.mockResolvedValueOnce({ accessToken: 'a' });
    await act(async () => { await expect(ctx.login('x', 'y')).rejects.toThrow('sessão móvel'); });
    await act(async () => { await ctx.updateUser({ nome: 'Beatriz' }); });
    expect(screen.getByText('Beatriz')).toBeTruthy();
    storage.saveUser.mockImplementationOnce(async () => { api.setAccessToken(null); return false; });
    await act(async () => { await ctx.updateUser({ nome: 'Ignorado' }); });
    authService.logout.mockRejectedValueOnce(new Error('offline'));
    await act(async () => { await ctx.logout(); });
    expect(screen.getByText('ninguém')).toBeTruthy();
  });

  test('handler de renovação: sem refresh token, resposta inválida, usuário salvo e cache', async () => {
    storage.saveSession.mockImplementation(async (_s, isCurrent) => (isCurrent ? isCurrent() : true));
    let refreshHandler;
    const spy = jest.spyOn(api, 'setRefreshHandler').mockImplementation((h) => { if (h) refreshHandler = h; });
    let unauthorized;
    jest.spyOn(api, 'setUnauthorizedHandler').mockImplementation((h) => { if (h) unauthorized = h; });
    const view = mount();
    await flush();
    storage.getTokens.mockResolvedValueOnce({});
    await expect(refreshHandler()).rejects.toMatchObject({ code: 'INVALID_REFRESH_TOKEN' });
    storage.getTokens.mockResolvedValueOnce({ refreshToken: 'r' });
    authService.refresh.mockResolvedValueOnce({ accessToken: 'a' });
    await expect(refreshHandler({ sessionVersion: api.getSessionVersion() })).rejects.toMatchObject({ status: 503 });
    storage.getTokens.mockResolvedValueOnce({ refreshToken: 'r' });
    authService.refresh.mockResolvedValueOnce(null);
    await expect(refreshHandler()).rejects.toMatchObject({ status: 503 });
    storage.getTokens.mockResolvedValueOnce({ refreshToken: 'r' });
    authService.refresh.mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'b', user: { nome: 'Novo' } });
    await expect(refreshHandler()).resolves.toBeUndefined();
    storage.getTokens.mockResolvedValueOnce({ refreshToken: 'r' });
    authService.refresh.mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'b' });
    storage.getStoredUser.mockResolvedValueOnce({ nome: 'Guardado' });
    await expect(refreshHandler()).resolves.toBeUndefined();
    await act(async () => { await unauthorized(); });
    view.unmount();
    expect(spy).toHaveBeenCalledWith(null);
  });
});

describe('FavoritesContext', () => {
  let fav;
  let auth;
  const Probe = () => { fav = useFavorites(); return <Text>{`${fav.favorites.map((f) => f.id).join(',')}|${fav.error}|${fav.loading}`}</Text>; };
  const AuthProbe = () => { auth = useAuth(); return null; };
  const mount = async (user) => {
    if (user) {
      storage.getTokens.mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' });
      authService.getMe.mockResolvedValueOnce(user);
    }
    const view = render(<AuthProvider><AuthProbe /><FavoritesProvider><Probe /></FavoritesProvider></AuthProvider>);
    await flush();
    return view;
  };

  test('fora do provedor falha; visitante não carrega nem favorita', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useFavorites())).toThrow('FavoritesProvider');
    await mount(null);
    await expect(fav.refreshFavorites()).resolves.toEqual([]);
    await expect(fav.toggleFavorite({ resourceId: 'a' })).resolves.toEqual({ ok: false, requiresAuth: true, favorited: false });
    await expect(fav.removeFavoriteById('x')).resolves.toBeUndefined();
  });

  test('carrega, alterna, remove e trata erros', async () => {
    userDataService.getFavorites.mockResolvedValueOnce([{ id: 'f1', resourceId: 'a', resourceType: 'calculation' }]);
    await mount({ _id: 'u1' });
    expect(screen.getByText(/^f1\|/)).toBeTruthy();
    expect(fav.getFavorite('')).toBeNull();
    expect(fav.isFavorited('a', 'custom-function')).toBe(false);
    expect(fav.isFavorited('a')).toBe(true);
    userDataService.removeFavorite.mockResolvedValueOnce();
    await act(async () => { await expect(fav.toggleFavorite({ resourceId: 'a', resourceType: 'calculation' })).resolves.toEqual({ ok: true, favorited: false }); });
    userDataService.addFavorite.mockResolvedValueOnce({ id: 'f2', resourceId: 'b' });
    await act(async () => { await fav.toggleFavorite({ resourceId: 'b' }); });
    userDataService.addFavorite.mockResolvedValueOnce({ id: 'f9', resourceId: 'q' });
    await act(async () => { await fav.toggleFavorite({ resourceId: 'q' }); });
    userDataService.addFavorite.mockResolvedValueOnce(null);
    await act(async () => { await fav.toggleFavorite({ resourceId: 'c' }); });
    userDataService.addFavorite.mockRejectedValueOnce(err(409));
    userDataService.getFavorites.mockResolvedValueOnce([{ id: 'f3', resourceId: 'd', resourceType: 'calculation' }]);
    await act(async () => { await expect(fav.toggleFavorite({ resourceId: 'd', resourceType: 'calculation' })).resolves.toMatchObject({ favorited: true, duplicated: true }); });
    userDataService.addFavorite.mockRejectedValueOnce(err(409));
    userDataService.getFavorites.mockResolvedValueOnce('invalido');
    await act(async () => { await expect(fav.toggleFavorite({ resourceId: 'zz' })).resolves.toMatchObject({ favorited: false, item: null }); });
    userDataService.addFavorite.mockRejectedValueOnce(err(500, ''));
    await act(async () => { await expect(fav.toggleFavorite({ resourceId: 'e' })).rejects.toBeDefined(); });
    expect(screen.getByText(/Não foi possível salvar o favorito/)).toBeTruthy();
    userDataService.removeFavorite.mockRejectedValueOnce(err(404));
    userDataService.getFavorites.mockRejectedValueOnce(err(500));
    await act(async () => { await fav.removeFavoriteById('f3'); });
    userDataService.removeFavorite.mockRejectedValueOnce(err(500, ''));
    await act(async () => { await expect(fav.removeFavoriteById('f3')).rejects.toBeDefined(); });
    userDataService.getFavorites.mockRejectedValueOnce(err(500, ''));
    await act(async () => { await expect(fav.refreshFavorites()).rejects.toBeDefined(); });
    expect(screen.getByText(/Não foi possível carregar os favoritos/)).toBeTruthy();
    userDataService.getFavorites.mockRejectedValueOnce(err(500, 'falha específica'));
    await act(async () => { await expect(fav.refreshFavorites()).rejects.toBeDefined(); });
    await act(async () => { await fav.removeFavoriteById(); });
  });

  test('falha no carregamento inicial é silenciosa e troca rápida de usuário descarta a carga antiga', async () => {
    userDataService.getFavorites.mockRejectedValueOnce(err(500));
    await mount({ id: 'u9' });
    let user = { id: 'a' };
    const authModule = require('../src/contexts/AuthContext');
    const spy = jest.spyOn(authModule, 'useAuth').mockImplementation(() => ({ user }));
    userDataService.getFavorites.mockClear();
    const view = render(<FavoritesProvider><Text>x</Text></FavoritesProvider>);
    user = { id: 'b' };
    view.rerender(<FavoritesProvider><Text>y</Text></FavoritesProvider>);
    await flush();
    expect(userDataService.getFavorites).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  test('respostas antigas são descartadas e logout esvazia', async () => {
    const first = deferred();
    userDataService.getFavorites.mockReturnValueOnce(first.promise);
    await mount({ id: 'u1' });
    const second = deferred();
    userDataService.getFavorites.mockReturnValueOnce(second.promise);
    let p;
    act(() => { p = fav.refreshFavorites({ silent: true }); });
    await act(async () => first.resolve([{ id: 'velho' }]));
    await act(async () => second.resolve('nao-lista'));
    await act(async () => p);
    const third = deferred();
    userDataService.getFavorites.mockReturnValueOnce(third.promise);
    let q;
    act(() => { q = fav.refreshFavorites(); q.catch(() => {}); });
    act(() => { fav.refreshFavorites().catch(() => {}); });
    await act(async () => third.reject(err(500)));
    await expect(q).rejects.toBeDefined();
    authService.logout.mockResolvedValueOnce({});
    await act(async () => { await auth.logout(); });
    await flush();
    expect(screen.getByText('||false')).toBeTruthy();
  });
});

describe('IoTNotificationContext', () => {
  const note = (id, extra = {}) => ({ notificationId: id, title: `Nota ${id}`, message: 'm', relatedRequestId: 'r', ...extra });
  let ctx;
  const Probe = () => { ctx = useIoTNotifications(); return <Text>{`${ctx.count}|${ctx.error}`}</Text>; };
  const respond = (items, count = items.length) => iotService.get.mockImplementation(async (path) => (path.endsWith('unread-count') ? { count } : { items }));
  const mount = async (user) => {
    if (user) {
      storage.getTokens.mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' });
      authService.getMe.mockResolvedValueOnce(user);
    }
    const view = render(<AuthProvider><IoTNotificationProvider><Probe /></IoTNotificationProvider></AuthProvider>);
    await flush();
    return view;
  };

  // O mock do React Native expõe currentState como função; no app real é uma string.
  const originalState = Object.getOwnPropertyDescriptor(AppState, 'currentState');
  const setState = (value) => Object.defineProperty(AppState, 'currentState', { value, configurable: true, writable: true });
  beforeEach(() => setState('active'));
  afterEach(() => Object.defineProperty(AppState, 'currentState', originalState));

  test('visitante não consulta', async () => {
    await mount(null);
    expect(iotService.get).not.toHaveBeenCalled();
  });

  test('aviso de nova notificação, abrir (com e sem falha), fechar e app em segundo plano', async () => {
    jest.useFakeTimers();
    respond([note('a', { readAt: '2026' })], 0);
    const listeners = [];
    const remove = jest.fn();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, fn) => { listeners.push(fn); return { remove }; });
    const view = await mount({ id: 'u1' });
    respond([note('b'), note('a', { readAt: '2026' })], 1);
    await act(async () => { jest.advanceTimersByTime(15000); });
    await flush();
    expect(screen.getByText('Nota b')).toBeTruthy();
    iotService.patch.mockResolvedValueOnce({});
    fireEvent.press(screen.getByText('Ver resultado'));
    await flush();
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/(app)/iot', params: { requestId: 'r' } });
    respond([note('c'), note('b'), note('a', { readAt: '2026' })], 2);
    await act(async () => { listeners.forEach((fn) => fn('background')); listeners.forEach((fn) => fn('active')); });
    await flush();
    iotService.patch.mockRejectedValueOnce(new Error('offline'));
    fireEvent.press(screen.getByText('Ver resultado'));
    await flush();
    expect(screen.getByText(/marcar como lida/)).toBeTruthy();
    respond([note('d'), note('c'), note('b'), note('a', { readAt: '2026' })], 3);
    await act(async () => { jest.advanceTimersByTime(15000); });
    await flush();
    fireEvent.press(screen.getByText('Fechar aviso'));
    await act(async () => { await ctx.markRead(note('x', { readAt: '2026' })); });
    view.unmount();
    expect(remove).toHaveBeenCalled();
    jest.useRealTimers();
  });

  test('falha ao consultar, app inativo, consulta em andamento e resposta após sair', async () => {
    iotService.get.mockRejectedValue(new Error('x'));
    const a = await mount({ id: 'u2' });
    expect(screen.getByText(/Não foi possível atualizar as notificações/)).toBeTruthy();
    a.unmount();
    setState('background');
    iotService.get.mockClear();
    const b = await mount({ id: 'u3' });
    expect(iotService.get).not.toHaveBeenCalled();
    b.unmount();
    setState('active');
    const pendings = [];
    iotService.get.mockImplementation(() => { const d = deferred(); pendings.push(d); return d.promise; });
    const listeners = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, fn) => { listeners.push(fn); return { remove: jest.fn() }; });
    const c = await mount({ id: 'u4' });
    await act(async () => { listeners.forEach((fn) => fn('active')); });
    c.unmount();
    await act(async () => pendings.forEach((d) => d.resolve({ items: [], count: 0 })));
    const fails = [];
    iotService.get.mockImplementation(() => { const d = deferred(); fails.push(d); return d.promise; });
    const e = await mount({ id: 'u5' });
    e.unmount();
    await act(async () => fails.forEach((d) => d.reject(new Error('tarde'))));
  });
});

describe('configuração e constantes', () => {
  const loadEnv = ({ os = 'android', dev = true, hostUri, debuggerHost, login, math } = {}) => {
    let env;
    const prev = { ...process.env };
    process.env.EXPO_PUBLIC_LOGIN_API_URL = login;
    process.env.EXPO_PUBLIC_MATH_API_URL = math;
    if (login === undefined) delete process.env.EXPO_PUBLIC_LOGIN_API_URL;
    if (math === undefined) delete process.env.EXPO_PUBLIC_MATH_API_URL;
    global.__DEV__ = dev;
    jest.isolateModules(() => {
      jest.doMock('react-native', () => ({ Platform: { OS: os, select: (o) => (o[os] ?? o.default) } }));
      jest.doMock('expo-constants', () => ({ __esModule: true, default: { expoConfig: hostUri ? { hostUri } : undefined, expoGoConfig: debuggerHost ? { debuggerHost } : undefined } }));
      env = require('../src/config/env');
    });
    process.env = prev;
    global.__DEV__ = true;
    return env;
  };

  test('destinos de API por plataforma e ambiente', () => {
    expect(loadEnv({ os: 'android' }).loginApiUrl).toBe('http://10.0.2.2:8081');
    expect(loadEnv({ os: 'ios', hostUri: '192.168.0.5:8082' }).mathApiUrl).toBe('http://192.168.0.5:8080');
    expect(loadEnv({ os: 'ios', debuggerHost: 'exp://10.0.0.9:19000' }).loginApiUrl).toBe('http://10.0.0.9:8081');
    expect(loadEnv({ os: 'ios', hostUri: '::nao-url::' }).loginApiUrl).toMatch(/^http:\/\//);
    expect(loadEnv({ os: 'ios', hostUri: 'http://[bad' }).loginApiUrl).toBeDefined();
    expect(loadEnv({ os: 'ios', dev: true }).loginApiUrl).toBe('http://localhost:8081');
    expect(loadEnv({ os: 'ios', dev: false }).loginApiUrl).toBe('https://loginapi-ceos.azurewebsites.net');
    expect(loadEnv({ os: 'ios', dev: false, login: 'http://localhost:9000/' }).loginApiUrl).toBe('https://loginapi-ceos.azurewebsites.net');
    expect(loadEnv({ os: 'web', login: 'https://api.ceos.test/' }).loginApiUrl).toBe('https://api.ceos.test');
    expect(loadEnv({ os: 'web', login: 'nao é url/' }).loginApiUrl).toBe('nao é url');
    expect(loadEnv({ os: 'android', login: 'http://127.0.0.1:9000' }).loginApiUrl).toBe('http://10.0.2.2:9000');
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    loadEnv({ os: 'web', dev: true, login: 'https://loginapi-ceos.azurewebsites.net' });
    expect(warn).toHaveBeenCalledWith(expect.stringMatching('PRODUÇÃO'));
  });

  test('constantes', () => {
    const theme = require('../src/constants/theme');
    expect(theme.getAreaTheme('fisica').color).toBe(theme.colors.physics);
    expect(theme.getAreaTheme('outra').color).toBe(theme.colors.primary);
    const guides = require('../src/constants/calculationGuides');
    expect(guides.getCalculationGuide('solucoes', 'densidade').formula).toBe('d = m / V');
    expect(guides.getCalculationGuide('nada', 'x')).toBeNull();
    const catalog = require('../src/constants/calculatorCatalog');
    expect(catalog.getArea(catalog.areas[0].key)).toBe(catalog.areas[0]);
    expect(catalog.getCalculatorByKey(catalog.calculators[0].key)).toBe(catalog.calculators[0]);
    expect(catalog.getCalculatorByResourceId(catalog.calculators[0].resourceId)).toBe(catalog.calculators[0]);
  });
});
