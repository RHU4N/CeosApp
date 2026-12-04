/* global __dirname */
// Mensagens de erro HTTP do app: mesma regra da Web (Ceos/src/infrastructure/api/httpErrorMessage.js).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const babel = require("@babel/core");

const filename = path.join(__dirname, "..", "src/services/httpErrorMessage.js");
const { code } = babel.transformSync(fs.readFileSync(filename, "utf8"), {
  filename,
  configFile: false,
  babelrc: false,
  plugins: ["@babel/plugin-transform-modules-commonjs"],
});
const mod = { exports: {} };
new Function("require", "module", "exports", code)(require, mod, mod.exports);
const { httpErrorMessage, apiMessage, UNAVAILABLE_MESSAGE } = mod.exports;

test("uses the API message from the standard error envelope", () => {
  const payload = { success: false, error: { code: "VALIDATION_ERROR", message: "Informe seu e-mail.", statusCode: 400 } };
  assert.equal(httpErrorMessage(400, payload), "Informe seu e-mail.");
});

test("accepts legacy string errors and success:false messages", () => {
  assert.equal(apiMessage({ error: "Token inválido" }), "Token inválido");
  assert.equal(apiMessage({ success: false, message: "Falhou." }), "Falhou.");
  assert.equal(apiMessage({ success: true, message: "ok" }), null);
});

test("an envelope without a message never becomes [object Object]", () => {
  const message = httpErrorMessage(404, { success: false, error: { code: "NOT_FOUND" } });
  assert.equal(message, "Não encontramos o que você procurou.");
  assert.doesNotMatch(message, /object Object/);
});

test("falls back by status for 429, 5xx and unknown statuses", () => {
  assert.match(httpErrorMessage(429, null), /Muitas tentativas/);
  assert.equal(httpErrorMessage(500, "<html>"), UNAVAILABLE_MESSAGE);
  assert.equal(httpErrorMessage(503, {}), UNAVAILABLE_MESSAGE);
  assert.equal(httpErrorMessage(418, undefined), "Não foi possível concluir a solicitação.");
});
