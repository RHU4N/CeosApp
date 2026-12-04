/* global __dirname */
// Regras de conta: mesmos casos de LoginAPICeos/__tests__/AccountRules.test.js e do Web.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const babel = require("@babel/core");

function load(relative, dependencies = {}) {
  const filename = path.join(__dirname, "..", relative);
  const { code } = babel.transformSync(fs.readFileSync(filename, "utf8"), {
    filename,
    configFile: false,
    babelrc: false,
    plugins: [["@babel/plugin-transform-react-jsx", { runtime: "automatic" }], "@babel/plugin-transform-modules-commonjs"],
  });
  const module = { exports: {} };
  new Function("require", "module", "exports", code)((name) => dependencies[name] || (name.startsWith('.') ? load(path.relative(path.join(__dirname, '..'), path.resolve(path.dirname(filename), name.endsWith('.js') ? name : name + '.js'))) : require(name)), module, module.exports);
  return module.exports;
}
const rules = load("src/domain/accountRules.js");

test("senha: frases, símbolos fora da lista antiga, acentos e gerenciadores são aceitos", () => {
  for (const senha of ["uma frase secreta", "Correta?Cavalo-2026", "pão de queijo mineiro", "vT9#qL2$wX8!mN4&", "a1".repeat(32)])
    assert.equal(rules.passwordProblem(senha), null, senha);
});

test("senha: curta, longa, acima de 72 bytes, só espaços, óbvia ou igual ao e-mail é recusada", () => {
  for (const [senha, message] of [
    ["abc1234", "pelo menos 8"],
    ["a".repeat(65), "no máximo 64"],
    ["😀".repeat(19), "longa demais"],
    ["          ", "apenas espaços"],
    ["12345678", "fácil de adivinhar"],
    ["zzzzzzzzzz", "fácil de adivinhar"],
  ])
    assert.match(rules.passwordProblem(senha), new RegExp(message), senha);
  assert.match(rules.passwordProblem("Aluno@Test.invalid", { email: "aluno@test.invalid" }), /igual ao e-mail/);
});

test("cadastro: telefone opcional, erros por campo e corpo normalizado para a API", () => {
  const form = { nome: "  Ana   Souza ", email: " Ana@Exemplo.com ", telefone: "", senha: "minha frase secreta", confirmarSenha: "minha frase secreta" };
  assert.deepEqual(rules.registrationErrors(form), {});
  assert.deepEqual(rules.registrationErrors({ ...form, email: "ana@exemplo", telefone: "123" }), {
    email: "Email inválido. Use o formato nome@exemplo.com.",
    telefone: "Telefone inválido. Use DDD e número, por exemplo (11) 91234-5678.",
  });
  const stub = () => null;
  const { registrationPayload } = load("src/app/register.js", {
    react: { useRef: stub, useState: stub },
    "react-native": { StyleSheet: { create: (s) => s } },
    "expo-router": {},
    "react-native-safe-area-context": {},
    "../components/CeosHeader": {},
    "../components/CeosFooter": {},
    "../components/FormInput": {},
    "../components/PrimaryButton": {},
    "../components/Feedback": {},
    "../constants/theme": { colors: {}, shadow: {} },
    "../services/authService": {},
    "../domain/accountRules": rules,
  });
  assert.deepEqual(registrationPayload(form), {
    nome: "Ana Souza",
    email: "ana@exemplo.com",
    telefone: "",
    senha: "minha frase secreta",
    confirmaSenha: "minha frase secreta",
  });
});

test("o arquivo de regras é igual ao do Web (quando o repositório irmão está presente)", () => {
  const web = path.join(__dirname, "..", "..", "Ceos", "src", "domain", "accountRules.js");
  if (!fs.existsSync(web)) return;
  const body = (f) => fs.readFileSync(f, "utf8").replace(/\r/g, "").split("\n").slice(3).join("\n");
  assert.equal(body(path.join(__dirname, "..", "src/domain/accountRules.js")), body(web));
});
