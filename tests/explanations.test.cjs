/* global __dirname */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const babel = require('@babel/core');

function loadModule(filename) {
  const source = fs.readFileSync(filename, 'utf8');
  const { code } = babel.transformSync(source, { plugins: ['@babel/plugin-transform-modules-commonjs'] });
  const module = { exports: {} };
  const localRequire = (name) => (name.startsWith('.') ? loadModule(require.resolve(path.resolve(path.dirname(filename), name))) : require(name));
  new Function('require', 'module', 'exports', code)(localRequire, module, module.exports);
  return module.exports;
}

const { buildCalculationExplanation, buildMatrixExplanation } = loadModule(path.join(__dirname, '..', 'src', 'domain', 'explanations', 'index.js'));
const { formatResult } = loadModule(path.join(__dirname, '..', 'src', 'domain', 'formatResult.js'));

const explanationCases = [
  ['funcao', 'funcao1', { a: 2, b: 3, x: 4 }, 'f(x) = ax + b', '2 × 4 = 8'],
  ['funcao', 'funcao2', { a: 1, b: -3, c: 2, x: 4 }, 'f(x) = ax² + bx + c', '4² = 16'],
  ['analise', 'permutacao', { n: 5 }, 'P(n) = n!', '5! = 120'],
  ['analise', 'combinacao', { n: 5, k: 2 }, 'C(n,k) = n! / (k!(n−k)!)', '120 / (2 × 6) = 10'],
  ['analise', 'arranjo', { n: 5, k: 2 }, 'A(n,k) = n! / (n−k)!', '120 / 6 = 20'],
  ['analise', 'arranjoRep', { n: 3, k: 2 }, 'AR(n,k) = nᵏ', '3^2 = 9'],
  ['estatistica', 'media', { numeros: [1, 2, 3, 4] }, 'x̄ = Σx / n', '10 / 4 = 2.5'],
  ['estatistica', 'mediana', { numeros: [1, 3, 5, 7, 9] }, 'valor central da lista ordenada', 'posição 3: 5'],
  ['estatistica', 'moda', { numeros: [1, 2, 2, 3] }, 'moda = valor de maior frequência', '2: 2'],
  ['financeiro', 'variacao', { p: 30, v: 10 }, 'Variação = (p / 100) × v', '0.3 × 10 = 3'],
  ['financeiro', 'variacao-percentual', { vi: 100, vf: 125 }, 'Variação % = (vf − vi) / vi × 100', '25 / 100 × 100 = 25%'],
  ['financeiro', 'juros-simples', { c: 100, i: 0.02, n: 2 }, 'J = C × i × n', '2 × 2 = 4'],
  ['financeiro', 'juros-compostos', { c: 100, i: 0.1, t: 2 }, 'M = C × (1 + i)ᵗ', '100 × 1.21 = 121'],
  ['cinetica', 'velocidade', { s0: 0, sf: 10, t0: 0, tf: 2 }, 'v = (sf − s0) / (tf − t0)', '10 / 2 = 5'],
  ['cinetica', 'aceleracao', { v0: 0, vf: 10, t0: 0, tf: 2 }, 'a = (vf − v0) / (tf − t0)', '10 / 2 = 5'],
  ['cinetica', 'mru', { s0: 0, v: 5, t: 2 }, 's = s0 + vt', '0 + 10 = 10'],
  ['cinetica', 'mruv-posicao', { s0: 0, v0: 2, a: 1, t: 3 }, 's = s0 + v0t + at² / 2', '0 + 6 + 4.5 = 10.5'],
  ['cinetica', 'mruv-velocidade', { v0: 2, a: 3, t: 4 }, 'v = v0 + at', '2 + 12 = 14'],
  ['cinetica', 'torricelli', { v0: 0, a: 2, s: 9, s0: 0 }, 'v² = v0² + 2a(s − s0)', 'v = √36 = 6'],
  ['cinetica', 'mcu-velocidade-angular', { periodo: 2 }, 'ω = 2π / T', '2π / 2 = 3.14159265'],
  ['cinetica', 'mcu-velocidade-linear', { omega: 4, raio: 2 }, 'v = ωr', '4 × 2 = 8'],
  ['cinetica', 'lancamento-velocidade', { v0: 20, angulo: 0.785398, t: 1 }, 'vx = v0 cos θ; vy = v0 sen θ − gt', '20 × cos(0.785398)'],
  ['cinetica', 'lancamento-alcance', { v0: 20, angulo: 0.785398 }, 'A = v0² sen(2θ) / g', '400 × sen(1.570796)'],
  ['cinetica', 'lancamento-altura-maxima', { v0: 20, angulo: 0.785398 }, 'H = v0² sen²(θ) / 2g', '400 × sen²(0.785398)'],
  ['cinetica', 'lancamento-tempo-voo', { v0: 20, angulo: 0.785398 }, 't = 2v0 sen(θ) / g', '2 × 20 × sen(0.785398)'],
  ['dinamica', 'forca-resultante', { m: 10, a: 2 }, 'Fr = ma', '10 × 2 = 20'],
  ['dinamica', 'peso', { m: 10 }, 'P = mg', '10 × 9,81 = 98.1'],
  ['dinamica', 'forca-atrito', { mu: 0.3, N: 50 }, 'Fat = μN', '0.3 × 50 = 15'],
  ['dinamica', 'forca-elastica', { k: 200, x: 0.1 }, 'Fel = kx', '200 × 0.1 = 20'],
  ['energia', 'trabalho', { F: 10, d: 5, angulo: 0 }, 'T = Fd cos(θ)', '10 × 5 × cos(0°) = 50'],
  ['energia', 'cinetica', { m: 2, v: 3 }, 'Ec = mv² / 2', '2 × 9 / 2 = 9'],
  ['energia', 'potencial-gravitacional', { m: 2, h: 5 }, 'Ep = mgh', '2 × 9,81 × 5 = 98.1'],
  ['energia', 'potencial-elastica', { k: 200, x: 0.1 }, 'Ep = kx² / 2', '200 × 0.010000000000000002 / 2 = 1'],
  ['energia', 'potencia', { T: 100, s0: 0, sf: 5 }, 'P = T / Δt', '100 / 5 = 20'],
  ['solucoes', 'concentracao-comum', { soluto: 10, volume: 2 }, 'C = msoluto / V', '5 g/L'],
  ['solucoes', 'molaridade', { soluto: 3, volume: 1 }, 'M = nsoluto / V', '3 mol/L'],
  ['solucoes', 'molalidade', { soluto: 2, solvente: 0.5 }, 'W = nsoluto / msolvente', '4 mol/kg'],
  ['solucoes', 'fracao-molar', { n1: 2, n2: 3 }, 'X1 = n1 / (n1 + n2)', '2 / 5 = 0.4'],
  ['solucoes', 'densidade', { massa: 10, volume: 5 }, 'd = m / V', '2 g/mL'],
];

test('as 39 operações não matriciais têm fórmula e resolução individualizadas', () => {
  assert.equal(explanationCases.length, 39);
  explanationCases.forEach(([kind, type, data, formula, detail]) => {
    const item = buildCalculationExplanation({ kind, type, data, result: 'resultado da API' });
    assert.equal(item.formula, formula, `${kind}:${type}`);
    const expected = detail.replace(/(\d)\.(\d)/g, '$1,$2');
    assert.ok(item.steps.some((entry) => entry.value.includes(expected)), `${kind}:${type}`);
    assert.ok(!item.steps.some((entry) => /\d\.\d/.test(entry.value)), `${kind}:${type} usa ponto decimal`);
    assert.equal(item.finalResult, 'resultado da API');
    assert.ok(!item.steps.some((entry) => entry.value.includes('MathAPI aplicou')), `${kind}:${type}`);
  });
});

test('as três operações matriciais explicam cada elemento da resposta', () => {
  const a = [[1, 2], [3, 4]];
  const b = [[5, 6], [7, 8]];
  [['soma', [[6, 8], [10, 12]], 4], ['subtracao', [[-4, -4], [-4, -4]], 4], ['multiplicacao', [[19, 22], [43, 50]], 4]].forEach(([operation, result, count]) => {
    const item = buildMatrixExplanation({ operation, a, b, result });
    assert.equal(item.steps.length, count);
    assert.equal(item.finalResult, formatResult(result));
    assert.doesNotMatch(item.finalResult, /[{}"]/);
  });
});

test('explica função linear com substituição e resultado confirmado pela API', () => {
  const item = buildCalculationExplanation({ kind: 'funcao', type: 'funcao1', data: { a: 2, b: 3, x: 4 }, result: 11 });
  assert.equal(item.formula, 'f(x) = ax + b');
  assert.equal(item.substitution, 'f(4) = 2 × 4 + 3');
  assert.deepEqual(item.steps.map((entry) => entry.value), ['2 × 4 = 8', '8 + 3 = 11']);
  assert.equal(item.finalResult, '11');
});

test('explica a posição no MRUV com o fator 1/2 correto', () => {
  const item = buildCalculationExplanation({ kind: 'cinetica', type: 'mruv-posicao', data: { s0: 0, v0: 10, a: 2, t: 5 }, result: 'Posição final = 75' });
  assert.equal(item.formula, 's = s0 + v0t + at² / 2');
  assert.match(item.steps[0].value, /at² \/ 2 = 2 × 25 \/ 2 = 25/);
  assert.match(item.steps[1].value, /0 \+ 50 \+ 25 = 75/);
});

test('explica variação aplicando percentual ao valor de referência', () => {
  const item = buildCalculationExplanation({ kind: 'financeiro', type: 'variacao', data: { p: 30, v: 10 }, result: 'Variação = 3' });
  assert.equal(item.formula, 'Variação = (p / 100) × v');
  assert.equal(item.steps[0].value, '30 / 100 = 0,3');
  assert.equal(item.steps[1].value, '0,3 × 10 = 3');
});

test('explica cada elemento da multiplicação de matrizes', () => {
  const item = buildMatrixExplanation({ operation: 'multiplicacao', a: [[1, 2], [3, 4]], b: [[5, 6], [7, 8]], result: [[19, 22], [43, 50]] });
  assert.equal(item.formula, 'Cᵢⱼ = Σₖ AᵢₖBₖⱼ');
  assert.deepEqual(item.steps.map((entry) => entry.value), ['1 × 5 + 2 × 7 = 19', '1 × 6 + 2 × 8 = 22', '3 × 5 + 4 × 7 = 43', '3 × 6 + 4 × 8 = 50']);
});

test('resultados da API viram texto legível, nunca JSON cru', () => {
  assert.equal(formatResult({ raizes: [-167] }), 'Raízes: -167');
  assert.equal(formatResult({ raizes: [2, 3.5] }), 'Raízes: 2; 3,5');
  assert.equal(formatResult({ raizes: [] }), 'Raízes: nenhuma raiz real');
  assert.equal(formatResult({ resultado: 11 }), '11');
  assert.equal(formatResult({ value: 0.1 + 0.2 }), '0,3');
  assert.equal(formatResult({ delta: 1, raizes: [2, 3] }), 'Δ: 1\nRaízes: 2; 3');
  assert.equal(formatResult({ velocidadeX: 3, alturaMaxima: 4 }), 'Velocidade horizontal: 3\nAltura maxima: 4');
  assert.equal(formatResult([[1, 2], [3, 4]]), '[ 1   2 ]\n[ 3   4 ]');
  assert.equal(formatResult(Infinity), 'infinito');
  assert.equal(formatResult(null), '—');
  assert.equal(formatResult('Velocidade média = 5'), 'Velocidade média = 5');
  for (const sample of [{ raizes: [-167] }, { a: { b: [1] } }, [[1]], { x: true }])
    assert.doesNotMatch(formatResult(sample), /[{}"]/);
  const web = path.join(__dirname, '..', '..', 'Ceos', 'src', 'domain', 'formatResult.js');
  if (fs.existsSync(web)) {
    const read = (f) => fs.readFileSync(f, 'utf8').split(String.fromCharCode(13)).join('');
    assert.equal(read(path.join(__dirname, '..', 'src', 'domain', 'formatResult.js')), read(web));
  }
});
