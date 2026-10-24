/* global __dirname */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const babel = require('@babel/core');

function loadExplanations() {
  const filename = path.join(__dirname, '..', 'src', 'domain', 'explanations', 'index.js');
  const source = fs.readFileSync(filename, 'utf8');
  const { code } = babel.transformSync(source, { plugins: ['@babel/plugin-transform-modules-commonjs'] });
  const module = { exports: {} };
  new Function('module', 'exports', code)(module, module.exports);
  return module.exports;
}

const { buildCalculationExplanation, buildMatrixExplanation } = loadExplanations();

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
  assert.equal(item.steps[0].value, '30 / 100 = 0.3');
  assert.equal(item.steps[1].value, '0.3 × 10 = 3');
});

test('explica cada elemento da multiplicação de matrizes', () => {
  const item = buildMatrixExplanation({ operation: 'multiplicacao', a: [[1, 2], [3, 4]], b: [[5, 6], [7, 8]], result: [[19, 22], [43, 50]] });
  assert.equal(item.formula, 'Cᵢⱼ = Σₖ AᵢₖBₖⱼ');
  assert.deepEqual(item.steps.map((entry) => entry.value), ['1 × 5 + 2 × 7 = 19', '1 × 6 + 2 × 8 = 22', '3 × 5 + 4 × 7 = 43', '3 × 6 + 4 × 8 = 50']);
});
