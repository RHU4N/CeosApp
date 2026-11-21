/* global __dirname */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const babel = require('@babel/core');

function loadModule(relative, dependencies = {}) {
  const filename = path.join(__dirname, '..', relative);
  const { code } = babel.transformSync(fs.readFileSync(filename, 'utf8'), {
    filename,
    configFile: false,
    babelrc: false,
    plugins: [
      ['@babel/plugin-transform-react-jsx', { runtime: 'automatic' }],
      '@babel/plugin-transform-modules-commonjs',
    ],
  });
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(
    (name) => {
      if (Object.prototype.hasOwnProperty.call(dependencies, name)) {
        return dependencies[name];
      }
      if (/\.(png|jpe?g|webp|gif|svg)$/i.test(name)) {
        return name;
      }
      return require(
        name.startsWith('.') ? path.resolve(path.dirname(filename), name) : name,
      );
    },
    module,
    module.exports,
  );
  return module.exports;
}

test('calculatorCatalog exports all 12 enabled calculators with canonical resourceIds, routes and helpers', () => {
  const catalog = loadModule('src/constants/calculatorCatalog.js');
  assert.equal(catalog.calculators.length, 12);
  assert.ok(catalog.calculators.every((item) => !item.disabled));

  const expected = [
    ['funcao', 'calc:matematica:funcao', '/calculator/funcao', undefined],
    ['matrizes', 'calc:matematica:matrizes', '/calculator/matrizes', undefined],
    ['analise', 'calc:matematica:analise', '/calculator/analise', undefined],
    ['estatistica', 'calc:matematica:estatistica', '/calculator/estatistica', undefined],
    ['financeiro', 'calc:matematica:financeiro', '/calculator/financeiro', undefined],
    ['cinetica', 'calc:fisica:cinetica', '/calculator/cinetica', 'Cinemática'],
    ['dinamica', 'calc:fisica:dinamica', '/calculator/dinamica', 'Dinâmica'],
    ['energia', 'calc:fisica:energia', '/calculator/energia', 'Energia'],
    ['ponto-de-orvalho', 'calc:fisica:termologia:ponto-de-orvalho', '/calculator/ponto-de-orvalho', 'Termologia'],
    ['solucoes', 'calc:quimica:solucoes', '/calculator/solucoes', undefined],
    ['estequiometria', 'calc:quimica:estequiometria', '/calculator/estequiometria', undefined],
    ['termoquimica', 'calc:quimica:termoquimica', '/calculator/termoquimica', undefined],
  ];

  for (const [key, resourceId, route, subarea] of expected) {
    const byKey = catalog.getCalculatorByKey(key);
    const byRes = catalog.getCalculatorByResourceId(resourceId);
    assert.ok(byKey, `missing calculator ${key}`);
    assert.equal(byKey, byRes);
    assert.equal(byKey.resourceId, resourceId);
    assert.equal(byKey.route, route);
    assert.equal(byKey.subarea, subarea);
  }

  assert.match(catalog.getArea('fisica').detail, /Termologia/i);
  assert.match(catalog.getArea('quimica').detail, /Estequiometria/i);
  assert.match(catalog.getArea('quimica').detail, /Termoquímica/i);
});

test('mathService exposes full-payload endpoints for stoichiometry, thermochemistry and dew point while preserving existing methods', async () => {
  const calls = [];
  const { mathService } = loadModule('src/services/mathService.js', {
    '../config/env': { mathApiUrl: 'https://math.test' },
    './apiClient': {
      request: async (url, opts) => {
        calls.push({ url, opts });
        return {
          resultado: '9.56 °C',
          pontoOrvalho: 9.56,
          formula: 'Magnus',
        };
      },
    },
  });

  const legacy = await mathService.calculateFunction('funcao1', { a: 2, b: 3, x: 4 });
  assert.equal(legacy, '9.56 °C');
  assert.equal(calls[0].url, 'https://math.test/funcao/linear');

  const stoich = await mathService.calculateStoichiometry('balanceamento', { equacao: 'H2 + O2 -> H2O' });
  assert.equal(calls[1].url, 'https://math.test/estequiometria/balanceamento');
  assert.equal(stoich.formula, 'Magnus');

  const thermo = await mathService.calculateThermochemistry('calor-sensivel', { massa: 200, calorEspecifico: 4.18, deltaT: 10 });
  assert.equal(calls[2].url, 'https://math.test/termoquimica/calor-sensivel');
  assert.equal(thermo.pontoOrvalho, 9.56);

  const dew = await mathService.calculateDewPoint({ temperatura: 24, umidadeRelativa: 40, origem: 'manual' });
  assert.equal(calls[3].url, 'https://math.test/termologia/ponto-de-orvalho');
  assert.equal(dew.pontoOrvalho, 9.56);
});

test('userDataService supports favorites creation and full custom-functions CRUD + validate + execute', async () => {
  const calls = [];
  const { userDataService } = loadModule('src/services/userDataService.js', {
    '../config/env': { loginApiUrl: 'https://login.test' },
    './apiClient': {
      request: async (url, opts) => {
        calls.push({ url, opts });
        if (url.endsWith('/validate')) return { valida: true, variaveisDetectadas: ['x'] };
        if (url.endsWith('/execute')) return { resultado: 10, resultadoFormatado: '10', usos: 3 };
        return { _id: 'abc123', nome: 'Item' };
      },
    },
  });

  const fav = await userDataService.addFavorite({ resourceId: 'calc:quimica:estequiometria', resourceType: 'calculation', nome: 'Estequiometria' });
  assert.equal(fav.id, 'abc123');
  assert.equal(calls[0].url, 'https://login.test/favorites');
  assert.equal(calls[0].opts.method, 'POST');
  assert.equal(calls[0].opts.auth, true);

  const single = await userDataService.getCustomFunction('abc123');
  assert.equal(single.id, 'abc123');
  assert.equal(calls[1].url, 'https://login.test/custom-functions/abc123');

  await userDataService.createCustomFunction({ nome: 'Teste', categoria: 'matematica', tipo: 'formula', formula: 'x*2', parametros: [{ nome: 'x' }] });
  assert.equal(calls[2].url, 'https://login.test/custom-functions');
  assert.equal(calls[2].opts.method, 'POST');

  await userDataService.updateCustomFunction('abc123', { nome: 'Teste 2' });
  assert.equal(calls[3].url, 'https://login.test/custom-functions/abc123');
  assert.equal(calls[3].opts.method, 'PATCH');

  const val = await userDataService.validateCustomFunction({ formula: 'x*2', parametros: [{ nome: 'x' }] });
  assert.equal(val.valida, true);
  assert.equal(calls[4].url, 'https://login.test/custom-functions/validate');

  const exec = await userDataService.executeCustomFunction('abc123', { x: 5 });
  assert.equal(exec.resultado, 10);
  assert.equal(calls[5].url, 'https://login.test/custom-functions/abc123/execute');
  assert.deepEqual(calls[5].opts.body, { valores: { x: 5 } });
});
