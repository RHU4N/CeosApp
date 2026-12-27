// Estequiometria: seis operações, validações, envio do payload, histórico e painéis do resultado.
import { mockState, resetMockState, pressStyles } from './helpers/screenMocks';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react-native';
import { mathService } from '../src/services/mathService';
import { userDataService } from '../src/services/userDataService';
import * as catalog from '../src/constants/calculatorCatalog';

const Screen = require('../src/app/calculator/estequiometria').default;

const press = (text, index = -1) => act(async () => { fireEvent.press(screen.getAllByText(text).at(index)); });
const label = (name, index = 0) => act(async () => { fireEvent.press(screen.getAllByLabelText(name).at(index)); });
const type = (name, value, index = 0) => fireEvent.changeText(screen.getAllByLabelText(name).at(index), value);
const shows = (text) => expect(screen.getAllByText(text, { exact: false }).length).toBeGreaterThan(0);
const operation = async (name) => {
  await label(/^Operação:/);
  await label(name);
};
const example = async () => {
  await label('Ver fórmula e exemplo');
  await press('Usar este exemplo');
};
const calculate = async () => { await press('Calcular'); };
const sent = () => mathService.calculateStoichiometry.mock.calls.at(-1);
// Cada linha: campos a alterar antes de calcular e a mensagem esperada.
const rejects = async (cases) => {
  for (const [changes, message] of cases) {
    for (const [field, value, index] of changes) type(field, value, index);
    await calculate();
    shows(message);
  }
};

beforeEach(() => {
  resetMockState();
  mathService.calculateStoichiometry.mockResolvedValue({ resultado: 1 });
  userDataService.saveHistory.mockResolvedValue({});
});

test('balanceamento: navegação, equações rápidas, exemplo, validação e conservação', async () => {
  const view = render(<Screen />);
  for (const node of screen.getAllByText('Céos')) await act(async () => { fireEvent.press(node); });
  await press('Química', 0);
  for (const to of ['/(app)', '/(app)/calculators?area=quimica']) expect(mockState.router.replace).toHaveBeenCalledWith(to);
  await press('Fe + O2 -> Fe2O3');
  await example();
  pressStyles(view.UNSAFE_root);
  mathService.calculateStoichiometry.mockResolvedValueOnce({
    resultado: '2 H2 + O2 -> 2 H2O', equacaoBalanceada: 'ignorada no balanceamento',
    conservacao: { H: { reagentes: 4, produtos: 4, conservado: true }, O: { reagentes: 2, produtos: 1 } },
  });
  await calculate();
  expect(sent()).toEqual(['balanceamento', { equacao: 'CaCO3 -> CaO + CO2' }]);
  expect(userDataService.saveHistory).not.toHaveBeenCalled();
  shows('Conservação de átomos');
  expect(screen.queryByText('ignorada no balanceamento')).toBeNull();
  await rejects([[[['Equação química', '  ']], 'Informe a equação química.']]);
});

test('massa molar: valida, usa o exemplo, mostra composição e salva histórico', async () => {
  mockState.auth.user = { id: 'u' };
  render(<Screen />);
  await operation('Massa molar');
  await rejects([[[], 'Informe a fórmula química.']]);
  type('Fórmula química', 'x');
  await example();
  mathService.calculateStoichiometry.mockResolvedValueOnce({
    resultado: 100.086, composicao: [{ elemento: 'Ca', quantidade: 1, massaAtomica: 40.078, subtotal: 40.078 }],
  });
  await calculate();
  expect(sent()).toEqual(['massa-molar', { formula: 'CaCO3' }]);
  shows('Composição elementar');
  expect(userDataService.saveHistory).toHaveBeenLastCalledWith(expect.objectContaining({ tipo: 'Quimica:Estequiometria:massa-molar' }));

  userDataService.saveHistory.mockRejectedValueOnce({});
  mathService.calculateStoichiometry.mockResolvedValueOnce(undefined);
  await calculate();
  shows('não foi possível salvar no histórico');
  mathService.calculateStoichiometry.mockRejectedValueOnce({});
  await calculate();
  shows('Não foi possível calcular agora.');
});

test('conversão: valida cada campo e monta o payload nos dois sentidos', async () => {
  render(<Screen />);
  await operation('Conversão g ↔ mol');
  const massaMolar = 'Massa molar (g/mol) (opcional se informar fórmula)';
  const formula = 'Fórmula química (opcional se informar massa molar)';
  await rejects([
    [[], 'massa não negativa válida'],
    [[['Massa (g)', '-1']], 'massa não negativa válida'],
    [[['Massa (g)', '10'], [massaMolar, 'abc']], 'A massa molar deve ser um número positivo.'],
    [[[massaMolar, '0']], 'A massa molar deve ser um número positivo.'],
    [[[massaMolar, '']], 'Informe a fórmula química ou a massa molar.'],
  ]);
  await example();
  await calculate();
  expect(sent()).toEqual(['conversao', { direcao: 'gramas-para-mols', massa: 36.03, formula: 'H2O' }]);

  await press('Mols → Gramas');
  await rejects([[[['Quantidade de matéria (mol)', '']], 'quantidade não negativa válida']]);
  type('Quantidade de matéria (mol)', '2');
  type(formula, '');
  type(massaMolar, '18');
  await calculate();
  expect(sent()).toEqual(['conversao', { direcao: 'mols-para-gramas', mols: 2, massaMolar: 18 }]);
});

test('proporção molar: valida cada campo, mostra equação balanceada e produtos', async () => {
  render(<Screen />);
  await operation('Proporção molar');
  await rejects([
    [[['Equação química', '']], 'Informe a equação química.'],
    [[['Equação química', 'H2 + O2 -> H2O']], 'Informe a espécie de origem.'],
    [[['Espécie de origem', 'O2']], 'Informe a espécie de destino.'],
    [[['Espécie de destino', 'H2O']], 'quantidade de mols não negativa'],
    [[['Quantidade de mols da origem (mol)', '-2']], 'quantidade de mols não negativa'],
  ]);
  await example();
  mathService.calculateStoichiometry.mockResolvedValueOnce({ resultado: 3, equacaoBalanceada: '2 H2 + O2 -> 2 H2O' });
  await calculate();
  expect(sent()).toEqual(['proporcao-molar', { equacao: 'H2 + O2 -> H2O', especieOrigem: 'O2', especieDestino: 'H2O', quantidadeMols: 1.5 }]);
  shows('Equação balanceada');
});

test('massa teórica: valida cada campo e envia massa ou mols do reagente', async () => {
  render(<Screen />);
  await operation('Massa teórica');
  await rejects([
    [[['Equação química', '']], 'Informe a equação química.'],
    [[['Equação química', 'H2 + O2 -> H2O']], 'Informe a fórmula do reagente.'],
    [[['Reagente', 'H2']], 'Informe a fórmula do produto.'],
    [[['Produto', 'H2O']], 'quantidade não negativa para o reagente'],
    [[['Massa do reagente (g)', '-1']], 'quantidade não negativa para o reagente'],
  ]);
  await example();
  await calculate();
  expect(sent()[1]).toEqual({ equacao: 'H2 + O2 -> H2O', reagente: 'H2', produto: 'H2O', massaReagente: 4.032 });
  await press('Mols (mol)');
  await calculate();
  expect(sent()[1].molsReagente).toBe(4.032);
});

test('reagente limitante: linhas dinâmicas, validação e análise do resultado', async () => {
  render(<Screen />);
  await operation('Reagente limitante');
  await rejects([
    [[['Equação química', '']], 'Informe a equação química.'],
    [[['Equação química', 'H2 + O2 -> H2O'], ['Fórmula', ' ', 0]], 'Informe a fórmula do reagente 1.'],
    [[['Fórmula', 'H2', 0]], 'valor não negativo para H2'],
    [[['Massa (g)', '-4', 0]], 'valor não negativo para H2'],
  ]);
  await press('+ Adicionar reagente');
  await label('Remover reagente 3');
  await example();
  await press('Mols (mol)', 0);
  mathService.calculateStoichiometry.mockResolvedValueOnce({
    resultado: 'H2',
    analiseReagentes: [
      { formula: 'H2', limitante: true, molsDisponiveis: 2 },
      { formula: 'O2', limitante: false, molsExcesso: 0.5 },
    ],
    produtosGerados: [{ formula: 'H2O', molsGerados: 2, massaGeradaG: 36 }],
  });
  await calculate();
  expect(sent()[1]).toEqual({ equacao: 'H2 + O2 -> H2O', reagentes: [{ formula: 'H2', mols: 4 }, { formula: 'O2', massa: 32 }], produtoAlvo: 'H2O' });
  shows('Análise dos reagentes');
  shows('Produtos gerados');

  type('Produto alvo (opcional)', ' ');
  await calculate();
  expect(sent()[1]).not.toHaveProperty('produtoAlvo');

  type('Equação química', ' -> H2O');
  await press('Preencher da equação');
  shows('Não foi possível identificar reagentes');
  type('Equação química', '');
  await press('Preencher da equação');
  shows('Não foi possível identificar reagentes');
  type('Equação química', '2 Na + Cl2 → NaCl');
  await press('Preencher da equação');
  expect(screen.getAllByLabelText('Fórmula').map((n) => n.props.value)).toEqual(['Na', 'Cl2']);

  await press('Limpar campos');
  expect(screen.getAllByLabelText('Fórmula')).toHaveLength(1);
});

test('sem item no catálogo usa o identificador fixo do favorito', () => {
  jest.spyOn(catalog, 'getCalculatorByKey').mockReturnValueOnce(undefined);
  render(<Screen />);
  shows('Favoritar');
});
