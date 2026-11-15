/* global __dirname */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const babel = require('@babel/core');

function loadEnv({ os = 'android', dev = false, env = {} } = {}) {
  const filename = path.join(__dirname, '../src/config/env.js');
  const { code } = babel.transformSync(fs.readFileSync(filename, 'utf8'), {
    filename, configFile: false, babelrc: false,
    plugins: ['@babel/plugin-transform-modules-commonjs'],
  });
  const module = { exports: {} };
  new Function('require', 'module', 'exports', 'process', '__DEV__', code)(
    name => name === 'react-native'
      ? { Platform: { OS: os, select: values => values[os] ?? values.default } }
      : { default: {}, __esModule: true },
    module, module.exports, { env }, dev,
  );
  return module.exports;
}

for (const os of ['android', 'ios']) {
  test(`${os} release without overrides uses Azure directly`, () => {
    const urls = loadEnv({ os });
    assert.equal(urls.loginApiUrl, 'https://loginapi-ceos.azurewebsites.net');
    assert.equal(urls.mathApiUrl, 'https://mathapi-ceos.azurewebsites.net');
  });
}

test('development without overrides keeps Android emulator local backends', () => {
  const urls = loadEnv({ dev: true });
  assert.equal(urls.loginApiUrl, 'http://10.0.2.2:8081');
  assert.equal(urls.mathApiUrl, 'http://10.0.2.2:8080');
});

test('explicit environment URLs remain configurable and normalized', () => {
  const urls = loadEnv({ env: {
    EXPO_PUBLIC_LOGIN_API_URL: 'https://login.example.test/',
    EXPO_PUBLIC_MATH_API_URL: 'https://math.example.test///',
  } });
  assert.equal(urls.loginApiUrl, 'https://login.example.test');
  assert.equal(urls.mathApiUrl, 'https://math.example.test');
});

test('production environment declares both Azure URLs', () => {
  const source = fs.readFileSync(path.join(__dirname, '../.env.production'), 'utf8');
  const env = Object.fromEntries(source.split(/\r?\n/).filter(line => line && !line.startsWith('#')).map(line => line.split('=')));
  const urls = loadEnv({ env });
  assert.equal(urls.loginApiUrl, 'https://loginapi-ceos.azurewebsites.net');
  assert.equal(urls.mathApiUrl, 'https://mathapi-ceos.azurewebsites.net');
});
