/* global __dirname */
// Mesmo arquivo da Web (Ceos/src/domain/formatResult.js): resultados sempre com vírgula decimal.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const babel = require("@babel/core");

const filename = path.join(__dirname, "..", "src/domain/formatResult.js");
const { code } = babel.transformSync(fs.readFileSync(filename, "utf8"), {
  filename, configFile: false, babelrc: false, plugins: ["@babel/plugin-transform-modules-commonjs"],
});
const mod = { exports: {} };
new Function("require", "module", "exports", code)(require, mod, mod.exports);
const { formatResult, localizeDecimals } = mod.exports;

test("números e textos prontos da API usam vírgula decimal", () => {
  assert.equal(formatResult(16.65), "16,65");
  assert.equal(formatResult("16.65 °C"), "16,65 °C");
  assert.equal(formatResult({ resultado: "Variação = 0.1" }), "Variação = 0,1");
  assert.equal(localizeDecimals("2 * 3.14 / 5 = 1.2566"), "2 * 3,14 / 5 = 1,2566");
});

test("sem decimal entre dígitos, o texto não muda", () => {
  for (const text of ["C, H, O", "Resultado: 8.", "C6H12O6", "1, 2, 3", "g/mL"]) assert.equal(localizeDecimals(text), text);
});

test("o arquivo é idêntico ao da Web quando o repositório Ceos está ao lado", (t) => {
  const web = path.join(__dirname, "..", "..", "Ceos", "src", "domain", "formatResult.js");
  if (!fs.existsSync(web)) return t.skip("Ceos não está ao lado");
  const norm = (f) => fs.readFileSync(f, "utf8").replace(/\r\n/g, "\n");
  assert.equal(norm(filename), norm(web));
});

test("o cartão de resultado da MathAPI (ponto de orvalho, estequiometria, termoquímica) formata o valor principal", () => {
  // Achado da homologação de 04/12: o título mostrava "16.65 °C" e o detalhe "16,65 °C".
  const card = fs.readFileSync(path.join(__dirname, "..", "src/components/MathApiResultCard.js"), "utf8");
  assert.match(card, /import \{ formatResult \} from '\.\.\/domain\/formatResult'/);
  assert.match(card, /formatResult\(result\.resultado\)/);
  assert.match(card, /formatResult\(value\)/);
  assert.doesNotMatch(card, /String\(result\.resultado/);
});
