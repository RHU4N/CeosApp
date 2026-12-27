// Termoquímica: cinco operações, validações, envio do payload, histórico e classificação.
import { mockState, resetMockState, pressStyles } from './helpers/screenMocks';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react-native';
import { mathService } from '../src/services/mathService';
import { userDataService } from '../src/services/userDataService';
import * as catalog from '../src/constants/calculatorCatalog';

const Screen = require('../src/app/calculator/termoquimica').default;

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
const sent = () => mathService.calculateThermochemistry.mock.calls.at(-1)[1];
// Cada linha: campos a alterar antes de calcular e a mensagem esperada.
const rejects = async (cases) => {
  for (const [changes, message] of cases) {
    for (const [field, value, index] of changes) type(field, value, index);
    await calculate();
    shows(message);
  }
};

const MASSA = 'Massa (g)';
const CALOR = 'Calor específico c (J/g·°C)';
const TI = 'Temperatura inicial Ti (°C)';
const TF = 'Temperatura final Tf (°C)';
const DT = 'Variação de temperatura ΔT (°C)';

beforeEach(() => {
  resetMockState();
  mathService.calculateThermochemistry.mockResolvedValue({ resultado: 1 });
  userDataService.saveHistory.mockResolvedValue({});
});

test('calor sensível: navegação, validações, Ti/Tf ou ΔT e exemplo', async () => {
  const view = render(<Screen />);
  for (const node of screen.getAllByText('Céos')) await act(async () => { fireEvent.press(node); });
  await press('Química', 0);
  for (const to of ['/(app)', '/(app)/calculators?area=quimica']) expect(mockState.router.replace).toHaveBeenCalledWith(to);
  await rejects([
    [[], 'massa positiva'],
    [[[MASSA, '0']], 'massa positiva'],
    [[[MASSA, '100']], 'calor específico positivo'],
    [[[CALOR, '-1']], 'calor específico positivo'],
    [[[CALOR, '4']], 'temperaturas inicial (Ti) e final (Tf)'],
    [[[TI, '20']], 'temperaturas inicial (Ti) e final (Tf)'],
  ]);
  await press('Informar ΔT');
  await rejects([[[], 'Informe a variação de temperatura']]);
  type(DT, '-5');
  await calculate();
  expect(sent()).toEqual({ massa: 100, calorEspecifico: 4, deltaT: -5 });
  await example();
  pressStyles(view.UNSAFE_root);
  await calculate();
  expect(sent()).toEqual({ massa: 200, calorEspecifico: 4.18, temperaturaInicial: 20, temperaturaFinal: 30 });
});

test('variação de temperatura: validações, unidade e Ti opcional', async () => {
  render(<Screen />);
  await operation('Variação de temperatura (ΔT)');
  const ti = 'Temperatura inicial Ti (°C) (opcional)';
  await rejects([
    [[], 'calor trocado (Q)'],
    [[['Calor trocado Q (J)', '100']], 'massa positiva'],
    [[[MASSA, '-2']], 'massa positiva'],
    [[[MASSA, '2']], 'calor específico positivo'],
    [[[CALOR, '0']], 'calor específico positivo'],
    [[[CALOR, '4'], [ti, 'abc']], 'temperatura inicial numérica'],
  ]);
  type(ti, '');
  await press('Quilojoules (kJ)');
  await calculate();
  expect(sent()).toEqual({ calor: 100, unidadeCalor: 'kJ', massa: 2, calorEspecifico: 4 });
  await example();
  await calculate();
  expect(sent()).toEqual({ calor: 8360, unidadeCalor: 'J', massa: 200, calorEspecifico: 4.18, temperaturaInicial: 20 });
});

test('entalpia da reação: método padrão e molar', async () => {
  render(<Screen />);
  await operation('Entalpia da reação (ΔH)');
  await rejects([
    [[], 'entalpia dos produtos e a entalpia dos reagentes'],
    [[['Entalpia dos produtos (kJ)', '1']], 'entalpia dos produtos e a entalpia dos reagentes'],
  ]);
  await example();
  await calculate();
  expect(sent()).toEqual({ entalpiaProdutos: -393.5, entalpiaReagentes: 0 });

  await press('Entalpia molar');
  await rejects([
    [[], 'Informe a entalpia molar'],
    [[['Entalpia molar (kJ/mol)', '-10']], 'mols não negativa'],
    [[['Quantidade de matéria (mol)', '-1']], 'mols não negativa'],
  ]);
  await example();
  await calculate();
  expect(sent()).toEqual({ entalpiaMolar: -890.3, moles: 2 });
});

test('entalpia de formação: linhas dinâmicas e validação por substância', async () => {
  render(<Screen />);
  await operation('Entalpia de formação (ΔHf)');
  await rejects([
    [[['Substância', ' ']], 'Informe a substância 1 de reagentes.'],
    [[['Substância', 'CH4'], ['Coeficiente estequiométrico', '0']], 'coeficiente positivo para CH4'],
    [[['Coeficiente estequiométrico', 'x']], 'coeficiente positivo para CH4'],
    [[['Coeficiente estequiométrico', '1']], 'ΔHf° numérico para CH4'],
  ]);
  await press('+ Adicionar em reagentes');
  await label('Remover reagente 2');
  await press('+ Adicionar em produtos');
  await label('Remover produto 2');
  await example();
  await calculate();
  expect(sent()).toEqual({
    reagentes: [{ substancia: 'CH4', coeficiente: 1, entalpiaFormacao: -74.8 }, { substancia: 'O2', coeficiente: 2, entalpiaFormacao: 0 }],
    produtos: [{ substancia: 'CO2', coeficiente: 1, entalpiaFormacao: -393.5 }, { substancia: 'H2O', coeficiente: 2, entalpiaFormacao: -285.8 }],
  });
  await press('Limpar campos');
  expect(screen.getAllByLabelText('Substância')).toHaveLength(2);
});

test('classificação: ΔH ou Q, selo do processo, histórico e erros da API', async () => {
  mockState.auth.user = { id: 'u' };
  render(<Screen />);
  await operation('Classificar processo');
  await rejects([[[], 'valor numérico de ΔH']]);
  await example();
  mathService.calculateThermochemistry.mockResolvedValueOnce({ resultado: -285.8, processo: 'exotermico' });
  await calculate();
  expect(sent()).toEqual({ deltaH: -285.8 });
  shows('Exotérmico (libera)');
  expect(userDataService.saveHistory).toHaveBeenLastCalledWith(expect.objectContaining({ tipo: 'Quimica:Termoquimica:classificar-processo' }));

  await press('Calor trocado (Q)');
  await rejects([[[], 'valor numérico de Q']]);
  type('Calor absorvido Q (J)', '50');
  userDataService.saveHistory.mockRejectedValueOnce({});
  mathService.calculateThermochemistry.mockResolvedValueOnce(undefined);
  await calculate();
  expect(sent()).toEqual({ calor: 50 });
  shows('não foi possível salvar no histórico');
  mathService.calculateThermochemistry.mockRejectedValueOnce({});
  await calculate();
  shows('Não foi possível calcular agora.');
});

test('sem item no catálogo usa o identificador fixo do favorito', () => {
  jest.spyOn(catalog, 'getCalculatorByKey').mockReturnValueOnce(undefined);
  render(<Screen />);
  shows('Favoritar');
});

test('digitação manual em Tf, ΔHf, entalpia dos reagentes e ΔH chega ao cálculo', async () => {
  render(<Screen />);
  type(MASSA, '1');
  type(CALOR, '2');
  type(TI, '3');
  type(TF, '4');
  await calculate();
  expect(sent().temperaturaFinal).toBe(4);

  await operation('Entalpia da reação (ΔH)');
  type('Entalpia dos produtos (kJ)', '5');
  type('Entalpia dos reagentes (kJ)', '6');
  await calculate();
  expect(sent()).toEqual({ entalpiaProdutos: 5, entalpiaReagentes: 6 });

  await operation('Entalpia de formação (ΔHf)');
  // Com duas linhas, editar uma não altera a outra.
  await press('+ Adicionar em reagentes');
  type('Substância', 'CH4', 0);
  await label('Remover reagente 2');
  type('ΔHf° (kJ/mol)', '7', 0);
  type('ΔHf° (kJ/mol)', '8', 1);
  await calculate();
  expect(sent().reagentes[0].entalpiaFormacao).toBe(7);

  await operation('Classificar processo');
  type('ΔH (kJ)', '9');
  await calculate();
  expect(sent()).toEqual({ deltaH: 9 });
});
