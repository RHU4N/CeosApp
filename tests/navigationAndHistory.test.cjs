/* global __dirname */
// Regressões da homologação pré-banca de 04/12/2026:
// P1-1: com o app aberto e sem sessão, abrir uma tela privada (link ceosapp://history, profile, favorites) fechava o
//       app no build de release. O NavigationGate montava a tela e fazia router.replace('/login') durante a montagem.
// P2-5: o histórico mostrava o tipo técnico ("Funções: funcao1", "FuncaoPersonalizada:… id=…").
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const babel = require('@babel/core');

const src = (f) => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');

test('P1-1: telas com dados da conta ficam em Tabs.Protected, guardadas pela sessão', () => {
  const tabs = src('app/(app)/_layout.js');
  const block = tabs.match(/<Tabs\.Protected guard=\{!!user\}>([\s\S]*?)<\/Tabs\.Protected>/);
  assert.ok(block, 'falta <Tabs.Protected guard={!!user}>');
  for (const name of ['history', 'iot', 'favorites', 'custom-functions']) {
    assert.match(block[1], new RegExp(`<Tabs\\.Screen name="${name}"`), `${name} fora do grupo protegido`);
    // Cada tela só pode estar declarada uma vez (regra do Expo Router para rotas protegidas).
    assert.equal(tabs.split(`name="${name}"`).length - 1, 1, `${name} declarada mais de uma vez`);
  }
});

test('P1-1: nenhum redirecionamento ao login durante a montagem de tela privada', () => {
  const root = src('app/_layout.js');
  assert.doesNotMatch(root, /router\.replace\(['"]\/login['"]\)/);
  assert.doesNotMatch(root, /privateScreens/);
});

test('P1-1: Perfil sem sessão mostra o convite para entrar, sem redirecionar', () => {
  const profile = src('app/(app)/profile.js');
  assert.match(profile, /if \(!user\) return <Screen>[\s\S]*?Entre na sua conta[\s\S]*?router\.push\('\/login'\)/);
  // O hook de estado vem antes do retorno antecipado (regra dos hooks).
  assert.ok(profile.indexOf('useState(') < profile.indexOf('if (!user) return'));
});

const file = path.join(__dirname, '..', 'src', 'domain', 'historyLabel.js');
const { code } = babel.transformSync(fs.readFileSync(file, 'utf8'), { plugins: ['@babel/plugin-transform-modules-commonjs'] });
const mod = { exports: {} };
new Function('require', 'module', 'exports', code)(require, mod, mod.exports);
const { historyTitle, historyValues } = mod.exports;

test('P2-5: títulos legíveis para os tipos gravados pelo app e pela Web', () => {
  const cases = {
    'Funções: funcao1': 'Função · 1º grau',
    'Matematica:Funcao:funcao1': 'Função · 1º grau',
    'FuncaoPersonalizada:Area do retangulo': 'Função personalizada · Area do retangulo',
    'Fisica:Termologia:PontoDeOrvalho': 'Ponto de orvalho',
    'Matrizes: soma': 'Matrizes · Soma',
    'Estatística: media': 'Estatística · Média',
    'Quimica:Termoquimica:calor-sensivel': 'Termoquímica · Calor sensível',
    'MatematicaFinanceira:juros-simples': 'Matemática financeira · Juros simples',
  };
  for (const [tipo, esperado] of Object.entries(cases)) assert.equal(historyTitle(tipo), esperado, tipo);
});

test('P2-5: valores sem o id interno e com vírgula decimal', () => {
  assert.equal(historyValues('id=6b134cc569412f53ebba4174, b=2, h=3'), 'b=2; h=3');
  assert.equal(historyValues('m=100, c=4.18'), 'm=100; c=4,18');
  assert.equal(historyValues('numeros=1,2,3'), 'numeros=1,2,3');
});

test('P2-5: a tela de histórico usa os rótulos legíveis', () => {
  const screen = src('app/(app)/history.js');
  assert.match(screen, /historyTitle\(item\.tipo\)/);
  assert.match(screen, /historyValues\(item\.valores\)/);
  assert.doesNotMatch(screen, />\{item\.tipo\}</);
});

test('historyLabel.js é idêntico ao da Web quando o repositório Ceos está ao lado', (t) => {
  const web = path.join(__dirname, '..', '..', 'Ceos', 'src', 'domain', 'historyLabel.js');
  if (!fs.existsSync(web)) return t.skip('Ceos não está ao lado');
  const norm = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
  assert.equal(norm(file), norm(web));
});
