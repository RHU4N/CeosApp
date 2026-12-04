/* global __dirname */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const babel = require('@babel/core');

function load(relative, dependencies = {}) {
  const filename = path.join(__dirname, '..', relative);
  const { code } = babel.transformSync(fs.readFileSync(filename, 'utf8'), {
    filename, configFile: false, babelrc: false,
    plugins: [['@babel/plugin-transform-react-jsx', { runtime: 'automatic' }], '@babel/plugin-transform-modules-commonjs'],
  });
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)((name) => dependencies[name] || (name.startsWith('.') ? load(path.relative(path.join(__dirname, '..'), path.resolve(path.dirname(filename), name.endsWith('.js') ? name : name + '.js'))) : require(name)), module, module.exports);
  return module.exports;
}
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };

test('logout deletes tokens after an already-running Secure Store write; a retired queued refresh is skipped', async () => {
  const values = new Map(), writing = deferred(), release = deferred();
  let delayed = true, current = true;
  const secure = {
    async setItemAsync(key, value) {
      if (delayed) { writing.resolve(); await release.promise; }
      values.set(key, value);
    },
    async getItemAsync(key) { return values.get(key) || null; },
    async deleteItemAsync(key) { values.delete(key); },
  };
  const asyncStorage = {
    async setItem(key, value) { values.set(key, value); },
    async getItem(key) { return values.get(key) || null; },
    async removeItem(key) { values.delete(key); },
  };
  const storage = load('src/services/storageService.js', {
    'expo-secure-store': secure, '@react-native-async-storage/async-storage': asyncStorage,
  });
  const old = { accessToken: 'old', refreshToken: 'old-refresh', user: { id: 'a' } };
  const write = storage.saveSession(old, () => current);
  await writing.promise;
  current = false;
  const clear = storage.clearSession();
  const retired = storage.saveSession(old, () => current);
  delayed = false;
  release.resolve();
  await Promise.all([write, clear, retired]);
  assert.deepEqual(await storage.getTokens(), { accessToken: null, refreshToken: null });
  assert.equal(await storage.getStoredUser(), null);
});

test('the AuthProvider refresh handler cannot restore credentials or profile after logout', async () => {
  const client = load('src/services/apiClient.js');
  const entered = deferred(), renewed = deferred();
  let saved = { accessToken: 'a', refreshToken: 'refresh-a', user: { id: 'a' } };
  const effects = [], users = [];
  let stateCalls = 0;
  const hooks = {
    createContext: () => ({ Provider: 'test-auth-provider' }),
    useState: (initial) => { const userState = stateCalls++ === 0; return [initial, value => { if (userState) users.push(value); }]; },
    useCallback: f => f, useMemo: f => f(), useEffect: f => effects.push(f),
  };
  let refresh;
  const provider = load('src/contexts/AuthContext.js', {
    react: hooks,
    '../services/apiClient': { ...client, setRefreshHandler: f => { refresh = f; } },
    '../services/authService': { authService: {
      refresh: async () => { entered.resolve(); return renewed.promise; },
      logout: async () => {},
    } },
    '../services/storageService': {
      getTokens: async () => saved || {}, getStoredUser: async () => saved?.user,
      saveSession: async (session, current) => { if (current()) saved = session; },
      clearSession: async () => { saved = null; }, saveUser: async () => {},
    },
  }).AuthProvider({ children: null });
  effects[2](); // Install the real refresh callback, without running the restore effect.
  client.setAccessToken('a');
  const pending = refresh({ sessionVersion: client.getSessionVersion() });
  const rejected = assert.rejects(pending, { code: 'SESSION_CHANGED' });
  await entered.promise;
  await provider.props.value.logout();
  renewed.resolve({ accessToken: 'renewed-a', refreshToken: 'renewed-refresh-a', user: { id: 'a' } });
  await rejected;
  assert.equal(saved, null);
  assert.equal(users.at(-1), null);
});
