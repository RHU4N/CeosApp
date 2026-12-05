/* global __dirname */
// Ensaio de 05/12 com conta descartável criada pelo app: tudo funcionava, mas criar conta, Favoritos e as funções do
// usuário eram difíceis de achar (link pequeno no fim do login; atalhos só no menu ☰, no Perfil ou no fim da lista).
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const src = (f) => fs.readFileSync(path.join(__dirname, "..", "src", f), "utf8");

test("Início mostra os atalhos da conta logo abaixo do banner", () => {
  const home = src("app/(app)/index.js");
  assert.match(home, /<\/LinearGradient>\s*<AccountShortcuts \/>\s*<View style=\{styles\.hero\}>/);
  const card = src("components/AccountShortcuts.js");
  for (const href of ["/(app)/favorites", "/(app)/custom-functions", "/(app)/history"]) assert.ok(card.includes(`href: '${href}'`), href);
  for (const label of ["Favoritos", "Minhas funções", "Histórico"]) assert.ok(card.includes(`label: '${label}'`), label);
  assert.match(card, /title="Criar conta grátis" onPress=\{\(\) => router\.push\('\/register'\)\}/);
  assert.match(card, /router\.push\('\/login'\)/);
});

test("login: Criar conta é botão, e depois do cadastro abre com e-mail e confirmação", () => {
  const login = src("app/login.js");
  assert.match(login, /<PrimaryButton title="Criar conta grátis" variant="outline" onPress=\{\(\) => router\.push\('\/register'\)\}/);
  assert.doesNotMatch(login, /<Link href="\/register"/);
  assert.match(login, /params\.cadastro === '1'/);
  assert.match(login, /useState\(typeof params\.email === 'string' \? params\.email : ''\)/);
  assert.match(login, /Conta criada! Agora entre com sua senha\./);
  assert.match(src("app/register.js"), /router\.replace\(\{ pathname: '\/login', params: \{ email: payload\.email, cadastro: '1' \} \}\)/);
});

test("Perfil sem sessão oferece Entrar e Criar conta", () => {
  const profile = src("app/(app)/profile.js");
  assert.match(profile, /if \(!user\) return <Screen>[\s\S]*?router\.push\('\/login'\)[\s\S]*?title="Criar conta grátis"[\s\S]*?router\.push\('\/register'\)/);
});

test("Calcular: o cartão das funções do usuário vem antes das calculadoras", () => {
  const calc = src("app/(app)/calculators.js");
  assert.ok(calc.indexOf("{showCustomFunctionsShortcut ? (") < calc.indexOf("{visible.map((item) => {"));
});

test("função personalizada: substituição com vírgula decimal", () => {
  assert.match(src("app/(app)/custom-functions.js"), /Substituição: \{localizeDecimals\(execResult\.substituicao\)\}/);
});
