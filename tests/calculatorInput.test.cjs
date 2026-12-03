/* global __dirname */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const babel = require('@babel/core');

const file = path.join(__dirname, '..', 'src', 'domain', 'calculatorInput.js');
const { code } = babel.transformSync(fs.readFileSync(file, 'utf8'), { plugins: ['@babel/plugin-transform-modules-commonjs'] });
const mod = { exports: {} };
new Function('require', 'module', 'exports', code)(require, mod, mod.exports);
const { parseDecimal, parseNumberList, parseCalculatorFields } = mod.exports;

test('aceita decimal com vírgula (teclado pt-BR) ou ponto, negativos e notação científica', () => {
  assert.equal(parseDecimal('2,5'), 2.5);
  assert.equal(parseDecimal('2.5'), 2.5);
  assert.equal(parseDecimal(' -0,75 '), -0.75);
  assert.equal(parseDecimal(',5'), 0.5);
  assert.equal(parseDecimal('0'), 0);
  assert.equal(parseDecimal('1e3'), 1000);
});

test('rejeita texto, vazio, infinito, hexadecimal e separadores ambíguos', () => {
  for (const raw of ['', 'abc', '1,2,3', '1.000,5', 'Infinity', '0x10', '-', '1e999', undefined]) {
    assert.equal(parseDecimal(raw), null, String(raw));
  }
});

test('lista: vírgula separa valores; ponto e vírgula permite decimais com vírgula', () => {
  assert.deepEqual(parseNumberList('1, 2, 3'), [1, 2, 3]);
  assert.deepEqual(parseNumberList('1.5, -2'), [1.5, -2]);
  assert.deepEqual(parseNumberList('1,5; 2,5; 3'), [1.5, 2.5, 3]);
  assert.deepEqual(parseNumberList('1, 2,'), [1, 2]);
  assert.equal(parseNumberList('1, a'), null);
  assert.equal(parseNumberList(','), null);
});

test('campos do formulário: obrigatórios, opcionais e mensagens', () => {
  const fields = [{ key: 'a', label: 'Coeficiente A' }, { key: 'x', label: 'X', optional: true }];
  assert.deepEqual(parseCalculatorFields(fields, { a: '2,5' }), { data: { a: 2.5 } });
  assert.deepEqual(parseCalculatorFields(fields, { a: '' }), { error: 'Informe coeficiente a.' });
  assert.deepEqual(parseCalculatorFields(fields, { a: 'dois' }), { error: 'Informe um valor numérico para coeficiente a.' });
  const list = [{ key: 'numeros', label: 'Números' }];
  assert.deepEqual(parseCalculatorFields(list, { numeros: '1,5; 2' }), { data: { numeros: [1.5, 2] } });
  assert.match(parseCalculatorFields(list, { numeros: '1; x' }).error, /ponto e vírgula/);
});

test('a tela da calculadora usa o conversor compartilhado', () => {
  const screen = fs.readFileSync(path.join(__dirname, '..', 'src', 'app', 'calculator', '[kind].js'), 'utf8');
  assert.match(screen, /parseCalculatorFields\(fields, values\)/);
  assert.doesNotMatch(screen, /Number\.isNaN\(Number\(raw\)\)/);
});
