// Domínio e serviços do app (sem rede: fetch, SecureStore e AsyncStorage substituídos).
import { renderHook } from '@testing-library/react-native';
import { parseDecimal, parseNumberList, parseCalculatorFields } from '../src/domain/calculatorInput';
import { extractFormulaVariables } from '../src/domain/customFunctions/formulaVariables';
import { buildCalculationExplanation, buildMatrixExplanation } from '../src/domain/explanations';
import { formatResult, localizeDecimals } from '../src/domain/formatResult';
import { historyTitle, historyValues } from '../src/domain/historyLabel';
import * as accountRules from '../src/domain/accountRules';
import { httpErrorMessage, apiMessage, UNAVAILABLE_MESSAGE } from '../src/services/httpErrorMessage';
import { useTTS } from '../src/hooks/useTTS';

jest.mock('expo-secure-store', () => {
  const store = new Map();
  return {
    setItemAsync: jest.fn(async (k, v) => { store.set(k, v); }),
    getItemAsync: jest.fn(async (k) => (store.has(k) ? store.get(k) : null)),
    deleteItemAsync: jest.fn(async (k) => { store.delete(k); }),
  };
});
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const jsonResponse = (status, payload, contentType = 'application/json') => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: () => contentType },
  json: async () => payload,
});

beforeEach(() => { global.fetch = jest.fn(); });

describe('domínio', () => {
  test('calculatorInput', () => {
    expect(parseDecimal(1)).toBeNull();
    expect(parseDecimal('abc')).toBeNull();
    expect(parseDecimal('1e999')).toBeNull();
    expect(parseDecimal(' 1,5 ')).toBe(1.5);
    expect(parseNumberList('1,5; 2,5')).toEqual([1.5, 2.5]);
    expect(parseNumberList('1, x')).toBeNull();
    expect(parseNumberList(' , ')).toBeNull();
    const fields = [{ key: 'a', label: 'Valor A' }, { key: 'b', label: 'B', optional: true }, { key: 'numeros', label: 'Números' }];
    expect(parseCalculatorFields(fields, { a: '', numeros: '1' })).toEqual({ error: 'Informe valor a.' });
    expect(parseCalculatorFields(fields, { a: 'x', numeros: '1' })).toEqual({ error: 'Informe um valor numérico para valor a.' });
    expect(parseCalculatorFields(fields, { a: '2', numeros: '1, x' }).error).toMatch('números válidos');
    expect(parseCalculatorFields(fields, { a: '2', b: undefined, numeros: '1, 2' })).toEqual({ data: { a: 2, numeros: [1, 2] } });
  });

  test('formulaVariables', () => {
    expect(extractFormulaVariables(5)).toEqual([]);
    expect(extractFormulaVariables('  ')).toEqual([]);
    expect(extractFormulaVariables('sqrt (x) + pi * x + y_1 + e + sin(z) + constructor + 2')).toEqual(['x', 'y_1', 'z']);
  });

  test('explicações de cada calculadora', () => {
    const build = (kind, type, data) => buildCalculationExplanation({ kind, type, data, result: 1 });
    expect(buildCalculationExplanation({ kind: 'funcao', type: 'funcao1', data: {}, result: null })).toBeNull();
    expect(buildCalculationExplanation({ kind: 'funcao', type: 'funcao1', data: {} })).toBeNull();
    expect(build('funcao', 'funcao1', { a: 2, b: 4 }).operation).toBe('Função linear');
    expect(build('funcao', 'funcao1', { a: 2, b: 4, x: 1 }).steps).toHaveLength(2);
    expect(build('funcao', 'funcao2', { a: 1, b: 2, c: 3, x: 2 }).operation).toBe('Função quadrática');
    expect(build('funcao', 'funcao2', { a: 1, b: -3, c: 2 }).operation).toMatch('Raízes');
    expect(build('funcao', 'funcao2', { a: 1, b: 0, c: 1 }).steps[1].value).toBeDefined();
    for (const type of ['permutacao', 'combinacao', 'arranjo', 'arranjoRep']) expect(build('analise', type, { n: 5, k: 2 }).operation).toBeTruthy();
    for (const type of ['media', 'moda']) expect(build('estatistica', type, { numeros: [1, 2, 2] }).operation).toBeTruthy();
    expect(build('estatistica', 'mediana', { numeros: [3, 1, 2] }).steps[0].value).toMatch('posição');
    expect(build('estatistica', 'mediana', { numeros: [4, 1, 2, 3] }).steps[0].value).toMatch('/ 2');
    expect(build('estatistica', 'media', {}).substitution).toBeDefined();
    for (const type of ['variacao', 'variacao-percentual', 'juros-simples', 'juros-compostos']) expect(build('financeiro', type, { p: 10, v: 100, vi: 100, vf: 120, c: 100, i: 0.1, n: 2, t: 2 }).operation).toBeTruthy();
    const kin = { s0: 0, sf: 10, t0: 0, tf: 2, v0: 1, vf: 5, v: 3, a: 2, t: 2, s: 5, periodo: 2, omega: 1, raio: 2, angulo: 0.5 };
    for (const type of ['velocidade', 'aceleracao', 'mru', 'mruv-posicao', 'mruv-velocidade', 'torricelli', 'mcu-velocidade-angular', 'mcu-velocidade-linear', 'lancamento-velocidade', 'lancamento-alcance', 'lancamento-altura-maxima', 'lancamento-tempo-voo']) {
      expect(build('cinetica', type, kin).operation).toBeTruthy();
    }
    expect(build('cinetica', 'lancamento-alcance', kin).note).toMatch('radianos');
    const phys = { m: 2, a: 3, mu: 0.5, N: 10, k: 100, x: 0.1, F: 10, d: 2, angulo: 60, v: 3, h: 5, T: 100, s0: 0, sf: 4 };
    for (const type of ['forca-resultante', 'peso', 'forca-atrito', 'forca-elastica']) expect(build('dinamica', type, phys).operation).toBeTruthy();
    for (const type of ['trabalho', 'cinetica', 'potencial-gravitacional', 'potencial-elastica', 'potencia']) expect(build('energia', type, phys).operation).toBeTruthy();
    expect(build('energia', 'trabalho', phys).note).toMatch('graus');
    for (const type of ['concentracao-comum', 'molaridade', 'molalidade', 'fracao-molar', 'densidade']) expect(build('solucoes', type, { soluto: 1, volume: 2, solvente: 3, n1: 1, n2: 3, massa: 4 }).operation).toBeTruthy();
    expect(build('outra', 'x', {}).formula).toBe('Fórmula não disponível');
    expect(build('funcao', 'funcao1', { a: 3, b: 1 }).steps[0].value).toMatch(/0,33/);
  });

  test('explicação de matrizes', () => {
    const a = [[1, 2], [3, 4]];
    const b = [[5, 6], [7, 8]];
    expect(buildMatrixExplanation({ operation: 'soma', a, b, result: [[6, 8], [10, 12]] }).steps[0].value).toMatch('+');
    expect(buildMatrixExplanation({ operation: 'subtracao', a, b, result: [[-4, -4], [-4, -4]] }).steps[0].value).toMatch('−');
    expect(buildMatrixExplanation({ operation: 'multiplicacao', a, b, result: [[19, 22], [43, 50]] }).steps[0].value).toMatch('×');
  });

  test('formatResult, historyLabel e accountRules (iguais ao Web)', () => {
    expect(formatResult(Infinity)).toBe('infinito');
    expect(formatResult(-Infinity)).toBe('−infinito');
    expect(formatResult(NaN)).toBe('indefinido');
    expect(formatResult(null)).toBe('—');
    expect(formatResult(true)).toBe('Sim');
    expect(formatResult(false)).toBe('Não');
    expect(formatResult('1.5 °C')).toBe('1,5 °C');
    expect(formatResult([])).toBe('nenhum valor');
    expect(formatResult([[1, 2], [3, 4]])).toBe('[ 1   2 ]\n[ 3   4 ]');
    expect(formatResult([1, 2])).toBe('1; 2');
    expect(formatResult({})).toBe('—');
    expect(formatResult({ resultado: 2 })).toBe('2');
    expect(formatResult({ raizes: [], delta: -1, valorTotal: 2, x1: 1 })).toMatch('Raízes: nenhuma raiz real');
    expect(formatResult(10n)).toBe('10');
    expect(localizeDecimals(1.5)).toBe('1,5');
    expect(historyTitle('')).toBe('Cálculo');
    expect(historyTitle()).toBe('Cálculo');
    expect(historyTitle('FuncaoPersonalizada:')).toBe('Função personalizada · sem nome');
    expect(historyTitle('FuncaoPersonalizada: Dobro')).toBe('Função personalizada · Dobro');
    expect(historyTitle('Cinemática: mru')).toMatch(' · ');
    expect(historyTitle('funcao2')).toMatch(/^Função · /);
    expect(historyTitle('alguma_coisaNova')).toBe('Alguma coisa nova');
    expect(historyTitle('Fisica:Termologia:Ponto de orvalho')).toBe('Ponto de orvalho');
    expect(historyTitle('Fisica:Cinetica:mru')).toMatch(' · ');
    expect(historyTitle('desconhecida:sub_tipo')).toBe('Desconhecida · Sub tipo');
    expect(historyTitle('x::-')).toBe('X · ');
    expect(historyValues('')).toBe('');
    expect(historyValues()).toBe('');
    expect(historyValues('a=2, b=3.5, id=6b1')).toBe('a=2; b=3,5');
    expect(accountRules.normalizeName()).toBe('');
    expect(accountRules.normalizeEmail()).toBe('');
    expect(accountRules.nameProblem('')).toBe('Informe seu nome.');
    expect(accountRules.nameProblem('ab')).toMatch('pelo menos');
    expect(accountRules.nameProblem('a'.repeat(101))).toMatch('no máximo');
    expect(accountRules.nameProblem('Ana Souza')).toBeNull();
    expect(accountRules.emailProblem('')).toBe('Informe seu e-mail.');
    expect(accountRules.emailProblem('x')).toMatch('inválido');
    expect(accountRules.emailProblem('a@b.com')).toBeNull();
    expect(accountRules.phoneProblem('')).toBeNull();
    expect(accountRules.phoneProblem('abc')).toMatch('inválido');
    expect(accountRules.phoneProblem('(11) 91234-5678')).toBeNull();
    expect(accountRules.passwordProblem(undefined)).toBe('Informe uma senha.');
    expect(accountRules.passwordProblem('curta')).toMatch('pelo menos');
    expect(accountRules.passwordProblem('a'.repeat(65))).toMatch('no máximo');
    for (const s of ['é'.repeat(40), '€'.repeat(30), '😀'.repeat(20)]) expect(accountRules.passwordProblem(s)).toMatch('longa demais');
    expect(accountRules.passwordProblem('        ')).toMatch('apenas espaços');
    expect(accountRules.passwordProblem('12345678')).toMatch('fácil');
    expect(accountRules.passwordProblem('aaaaaaaa')).toMatch('fácil');
    expect(accountRules.passwordProblem('ana@ceos.test', { email: 'ANA@ceos.test' })).toMatch('igual ao e-mail');
    expect(accountRules.passwordProblem('frase bem segura')).toBeNull();
    expect(accountRules.registrationErrors({ nome: '', email: '', telefone: '', senha: '', confirmarSenha: '' })).toHaveProperty('nome');
    expect(accountRules.registrationErrors({ nome: 'Ana Souza', email: 'a@b.com', telefone: '', senha: 'frase bem segura', confirmarSenha: 'outra' })).toEqual({ confirmarSenha: 'As senhas não conferem.' });
  });
});

describe('serviços', () => {
  test('httpErrorMessage', () => {
    expect(apiMessage({ error: ' x ' })).toBe(' x ');
    expect(apiMessage({ error: { message: 'm' } })).toBe('m');
    expect(apiMessage({ message: 'falha', success: false })).toBe('falha');
    expect(apiMessage({ message: 'ok', success: true })).toBeNull();
    expect(apiMessage(null)).toBeNull();
    expect(httpErrorMessage(503)).toBe(UNAVAILABLE_MESSAGE);
    expect(httpErrorMessage(404)).toMatch('Não encontramos');
    expect(httpErrorMessage(418)).toBe('Não foi possível concluir a solicitação.');
  });

  test('useTTS é silencioso no app', () => {
    const { result } = renderHook(() => useTTS());
    expect(result.current.enabled).toBe(false);
    expect(result.current.toggle()).toBeUndefined();
    expect(result.current.speak('x')).toBeUndefined();
  });

  test('mathService: rotas e desembrulho do resultado', async () => {
    const { mathService, mathRequestFull } = require('../src/services/mathService');
    global.fetch.mockImplementation(async () => jsonResponse(200, { success: true, data: { resultado: 7 } }));
    await expect(mathService.calculateFunction('funcao1', {})).resolves.toBe(7);
    await mathService.calculateFunction('outra', {});
    await mathService.calculateMatrix('soma', [[1]], [[1]]);
    await mathService.calculateAnalysis('permutacao', {});
    await mathService.calculateAnalysis('combinacao', {});
    await mathService.calculateFinancial('juros-simples', {});
    await mathService.calculateStatistics('media', { numeros: [1] });
    await mathService.calculateKinematics('mru', {});
    await mathService.calculateDynamics('peso', {});
    await mathService.calculateEnergy('cinetica', {});
    await mathService.calculateSolutions('densidade', {});
    await mathService.calculateStoichiometry('balanceamento', {});
    await mathService.calculateThermochemistry('calor-sensivel', {});
    await mathService.calculateDewPoint({});
    await expect(mathRequestFull('/x', {})).resolves.toEqual({ resultado: 7 });
    global.fetch.mockImplementation(async () => jsonResponse(200, { success: true, data: [1, 2] }));
    await expect(mathService.calculateDynamics('peso', {})).resolves.toEqual([1, 2]);
    global.fetch.mockImplementation(async () => jsonResponse(200, { success: true, data: 3 }));
    await expect(mathService.calculateDynamics('peso', {})).resolves.toBe(3);
    const urls = global.fetch.mock.calls.map(([url]) => url.replace(/^https?:\/\/[^/]+/, ''));
    expect(urls).toEqual(expect.arrayContaining(['/funcao/linear', '/funcao/outra', '/analise/fatorial', '/financeiro/juros/simples', '/cinetica/mru']));
  });

  test('userDataService, authService e iotService', async () => {
    const { userDataService } = require('../src/services/userDataService');
    const { authService } = require('../src/services/authService');
    const { iotService } = require('../src/services/iotService');
    global.fetch.mockImplementation(async () => jsonResponse(200, { success: true, data: [{ _id: 1 }, { id: 2 }, { nome: 'sem id' }, null] }));
    await expect(userDataService.getHistory()).resolves.toEqual([{ _id: 1, id: '1' }, { id: '2' }, { nome: 'sem id' }, null]);
    await userDataService.getFavorites();
    await userDataService.getCustomFunctions();
    global.fetch.mockImplementation(async () => jsonResponse(200, { success: true, data: { _id: 'x' } }));
    await expect(userDataService.saveHistory({})).resolves.toEqual({ _id: 'x', id: 'x' });
    await userDataService.addFavorite({});
    await userDataService.getCustomFunction('x');
    await userDataService.createCustomFunction({});
    await userDataService.updateCustomFunction('x', {});
    await userDataService.validateCustomFunction({});
    await userDataService.executeCustomFunction('x', {});
    await userDataService.removeHistory('x');
    await userDataService.clearHistory();
    await userDataService.removeFavorite('x');
    await userDataService.removeCustomFunction('x');
    global.fetch.mockImplementation(async () => jsonResponse(200, { success: true, data: 'texto' }));
    await expect(userDataService.getHistory()).resolves.toEqual([]);
    global.fetch.mockImplementation(async () => jsonResponse(200, { success: true, data: {} }));
    for (const call of [() => authService.login('a', 'b'), () => authService.refresh('r'), () => authService.getMe(), () => authService.logout(), () => authService.register({}), () => authService.updateUser('u', {})]) await call();
    await iotService.measurements({ deviceId: 'd', vazio: '', indef: undefined });
    await iotService.get('/iot/devices');
    await iotService.post('/iot/x');
    await iotService.post('/iot/x', { a: 1 }, 'chave');
    await iotService.patch('/iot/x');
    expect(global.fetch.mock.calls.some(([url]) => url.includes('deviceId=d') && !url.includes('vazio'))).toBe(true);
    expect(global.fetch.mock.calls.at(-2)[1].headers['Idempotency-Key']).toBe('chave');
  });

  test('storageService: sessão, usuário, limpeza e mutações descartadas', async () => {
    const storage = require('../src/services/storageService');
    await expect(storage.saveSession({ accessToken: 'a', refreshToken: 'r', user: { id: 'u' } })).resolves.toBe(true);
    await expect(storage.getTokens()).resolves.toEqual({ accessToken: 'a', refreshToken: 'r' });
    await expect(storage.getStoredUser()).resolves.toEqual({ id: 'u' });
    await expect(storage.saveUser({ id: 'u2' }, () => false)).resolves.toBe(false);
    await expect(storage.saveUser({ id: 'u2' })).resolves.toBe(true);
    await storage.clearSession();
    await expect(storage.getStoredUser()).resolves.toBeNull();
    const SecureStore = require('expo-secure-store');
    SecureStore.setItemAsync.mockRejectedValueOnce(new Error('cheio'));
    await expect(storage.saveSession({ accessToken: 'a', refreshToken: 'r', user: {} })).rejects.toThrow('cheio');
    await expect(storage.getTokens()).resolves.toBeDefined();
    SecureStore.setItemAsync.mockRejectedValueOnce(new Error('cheio'));
    await expect(storage.saveSession({ accessToken: 'a', refreshToken: 'r', user: {} })).rejects.toThrow('cheio');
    await expect(storage.getStoredUser()).resolves.toBeDefined();
    SecureStore.setItemAsync.mockRejectedValueOnce(new Error('cheio'));
    await expect(storage.saveSession({ accessToken: 'a', refreshToken: 'r', user: {} })).rejects.toThrow('cheio');
    await expect(storage.saveUser({ id: 'u3' })).resolves.toBe(true);
  });

  test('apiClient aborta requisições lentas após 25 s', async () => {
    jest.useFakeTimers();
    let api;
    jest.isolateModules(() => { api = require('../src/services/apiClient'); });
    global.fetch.mockImplementationOnce((url, { signal }) => new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
    }));
    const pending = api.request('http://x/lento');
    jest.advanceTimersByTime(25000);
    await expect(pending).rejects.toMatchObject({ code: 'TIMEOUT' });
    jest.useRealTimers();
  });
});

describe('apiClient', () => {
  const load = () => {
    let mod;
    jest.isolateModules(() => { mod = require('../src/services/apiClient'); });
    return mod;
  };

  test('sucesso com envelope, sem JSON, token e cabeçalhos', async () => {
    const api = load();
    api.setAccessToken('tok');
    global.fetch.mockResolvedValueOnce(jsonResponse(200, { success: true, data: { a: 1 } }));
    await expect(api.request('http://x/a', { auth: true, body: { b: 1 }, method: 'POST' })).resolves.toEqual({ a: 1 });
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer tok');
    global.fetch.mockResolvedValueOnce(jsonResponse(200, { success: true, data: 1 }));
    await expect(api.request('http://x/a', { envelope: true })).resolves.toEqual({ success: true, data: 1 });
    global.fetch.mockResolvedValueOnce(jsonResponse(204, null, ''));
    await expect(api.request('http://x/a')).resolves.toBeNull();
    global.fetch.mockResolvedValueOnce({ ok: true, status: 200, headers: { get: () => null }, json: async () => ({}) });
    await expect(api.request('http://x/a')).resolves.toBeNull();
    global.fetch.mockResolvedValueOnce(jsonResponse(200, { a: 2 }));
    await expect(api.request('http://x/a')).resolves.toEqual({ a: 2 });
    expect(api.getSessionVersion()).toBe(1);
    expect(api.setAccessToken('x', 99)).toBe(false);
    expect(api.setAccessToken('y', 1)).toBe(1);
  });

  test('erros de rede, timeout, sessão alterada e erro HTTP com campo', async () => {
    const api = load();
    const unauthorized = jest.fn();
    api.setUnauthorizedHandler(unauthorized);
    global.fetch.mockRejectedValueOnce(Object.assign(new Error('abort'), { name: 'AbortError' }));
    await expect(api.request('http://x/a')).rejects.toMatchObject({ code: 'TIMEOUT' });
    global.fetch.mockRejectedValueOnce(new Error('offline'));
    await expect(api.request('http://api.ceos.test/a')).rejects.toMatchObject({ code: 'NETWORK_ERROR', message: expect.stringMatching('api.ceos.test') });
    global.fetch.mockRejectedValueOnce(new Error('offline'));
    await expect(api.request('url inválida')).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
    global.__DEV__ = false;
    global.fetch.mockRejectedValueOnce(new Error('offline'));
    await expect(api.request('http://x/a')).rejects.toMatchObject({ message: expect.stringMatching('Sem conexão') });
    global.__DEV__ = true;
    global.fetch.mockImplementationOnce(async () => { api.setAccessToken('outro'); throw new Error('offline'); });
    await expect(api.request('http://x/a', { auth: true })).rejects.toMatchObject({ code: 'SESSION_CHANGED' });
    global.fetch.mockImplementationOnce(async () => { api.setAccessToken('outro2'); return jsonResponse(200, {}); });
    await expect(api.request('http://x/a', { auth: true })).rejects.toMatchObject({ code: 'SESSION_CHANGED' });
    global.fetch.mockResolvedValueOnce(jsonResponse(400, { error: { message: 'Campo ruim', code: 'VALIDATION_ERROR', field: 'email' } }));
    await expect(api.request('http://x/a')).rejects.toMatchObject({ status: 400, field: 'email', code: 'VALIDATION_ERROR' });
    global.fetch.mockResolvedValueOnce(jsonResponse(401, null, 'text/plain'));
    await expect(api.request('http://x/a')).rejects.toMatchObject({ status: 401 });
    expect(unauthorized).toHaveBeenCalledTimes(1);
    global.fetch.mockResolvedValueOnce(jsonResponse(401, {}));
    await expect(api.request('http://x/a', { notifyUnauthorized: false })).rejects.toMatchObject({ status: 401 });
    expect(unauthorized).toHaveBeenCalledTimes(1);
    api.setUnauthorizedHandler(null);
    global.fetch.mockResolvedValueOnce(jsonResponse(401, {}));
    await expect(api.request('http://x/a')).rejects.toMatchObject({ status: 401 });
  });

  test('renovação de sessão: sucesso, concorrência, falha 401 e outros erros', async () => {
    const api = load();
    api.setAccessToken('velho');
    let resolveRefresh;
    const refresh = jest.fn(() => new Promise((r) => { resolveRefresh = () => { api.setAccessToken('novo', api.getSessionVersion()); r(); }; }));
    api.setRefreshHandler(refresh);
    global.fetch
      .mockResolvedValueOnce(jsonResponse(401, {}))
      .mockResolvedValueOnce(jsonResponse(401, {}))
      .mockResolvedValue(jsonResponse(200, { success: true, data: 'ok' }));
    const a = api.request('http://x/a', { auth: true });
    const b = api.request('http://x/b', { auth: true });
    await new Promise((r) => setTimeout(r, 0));
    resolveRefresh();
    await expect(Promise.all([a, b])).resolves.toEqual(['ok', 'ok']);
    expect(refresh).toHaveBeenCalledTimes(1);

    global.fetch.mockReset();
    api.setRefreshHandler(async () => { throw Object.assign(new Error('expirada'), { status: 401 }); });
    global.fetch.mockResolvedValueOnce(jsonResponse(401, {}));
    await expect(api.request('http://x/a', { auth: true })).rejects.toMatchObject({ status: 401 });
    api.setRefreshHandler(async () => { throw Object.assign(new Error('rede'), { status: 0 }); });
    global.fetch.mockResolvedValueOnce(jsonResponse(401, {}));
    await expect(api.request('http://x/a', { auth: true })).rejects.toThrow('rede');
    // Token trocado por outra requisição: não renova de novo, só repete.
    api.setRefreshHandler(jest.fn());
    global.fetch.mockImplementationOnce(async () => { api.setAccessToken('trocado', api.getSessionVersion()); return jsonResponse(401, {}); }).mockResolvedValueOnce(jsonResponse(200, { data: 1 }));
    await expect(api.request('http://x/a', { auth: true })).resolves.toBe(1);
    // Sessão substituída durante a renovação.
    api.setRefreshHandler(async () => { api.setAccessToken('outra sessão'); });
    global.fetch.mockResolvedValueOnce(jsonResponse(401, {}));
    await expect(api.request('http://x/a', { auth: true })).rejects.toMatchObject({ code: 'SESSION_CHANGED' });
    api.setRefreshHandler(async () => { api.setAccessToken('outra'); throw Object.assign(new Error('x'), { status: 401 }); });
    global.fetch.mockResolvedValueOnce(jsonResponse(401, {}));
    await expect(api.request('http://x/a', { auth: true })).rejects.toMatchObject({ code: 'SESSION_CHANGED' });
  });
});
