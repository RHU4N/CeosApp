// Funções personalizadas: lista, formulário (criar e editar), validação, execução e exclusão.
import { mockState, resetMockState, pressStyles } from './helpers/screenMocks';
import React from 'react';
import { Alert, RefreshControl } from 'react-native';
import { render, screen, fireEvent, act } from '@testing-library/react-native';
import { userDataService } from '../src/services/userDataService';

const Screen = require('../src/app/(app)/custom-functions').default;

const flush = () => act(async () => {});
const press = (text, index = -1) => act(async () => { fireEvent.press(screen.getAllByText(text).at(index)); });
const label = (name) => act(async () => { fireEvent.press(screen.getByLabelText(name)); });
const type = (name, value, index = -1) => fireEvent.changeText(screen.getAllByLabelText(name).at(index), value);
const shows = (text) => expect(screen.getAllByText(text, { exact: false }).length).toBeGreaterThan(0);
const hides = (text) => expect(screen.queryAllByText(text, { exact: false })).toHaveLength(0);

const ohm = {
  id: 'f1', nome: 'Lei de Ohm', descricao: 'Corrente', categoria: 'fisica', tipo: 'formula', formula: 'u / r',
  parametros: [{ nome: 'u', descricao: 'Tensão' }, { nome: 'r' }, { nome: 'k', obrigatorio: false }], usos: 2,
};
const juros = { id: 'f2', nome: 'Juros', categoria: 'financeira', formula: '1 + 1' };

let alerta;
beforeEach(() => {
  resetMockState();
  mockState.auth.user = { id: 'u' };
  userDataService.getCustomFunction = jest.fn().mockResolvedValue(null);
  alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

async function open(list = [ohm, juros]) {
  userDataService.getCustomFunctions.mockResolvedValue(list);
  const view = render(<Screen />);
  await flush();
  return view;
}

test('carrega, atualiza e mostra erro com mensagem padrão; resposta que não é lista vira vazia', async () => {
  const view = await open(null);
  shows('Nenhuma função criada');
  userDataService.getCustomFunctions.mockRejectedValueOnce({});
  await act(async () => { await view.UNSAFE_getByType(RefreshControl).props.onRefresh(); });
  shows('Não foi possível carregar as funções.');
});

test('cadastro: valida campos, detecta variáveis, edita parâmetros e salva', async () => {
  const view = await open([]);
  await press('+ Nova função personalizada');
  pressStyles(view.UNSAFE_root);
  await press('Fechar formulário');
  hides('Cadastrar função');
  await press('+ Nova função personalizada');

  await press('Validar fórmula');
  shows('Informe uma fórmula antes de validar.');
  await press('Cadastrar função');
  shows('entre 3 e 100 caracteres');
  type('Nome da função', 'Área');
  await press('Cadastrar função');
  shows('Informe a expressão da fórmula.');

  type('Fórmula', 'pi');
  await press('Detectar da fórmula');
  shows('Nenhuma variável detectada');
  await press('+ Adicionar parâmetro');
  await press('+ Adicionar parâmetro');
  type('Nome da variável', 'extra', 0);
  type('Fórmula', 'b * h');
  await press('Detectar da fórmula');
  shows('Variáveis detectadas: b, h');
  shows('Parâmetros (3)');
  await press('Detectar da fórmula');
  shows('Parâmetros (3)');

  type('Descrição (opcional)', 'base', 1);
  fireEvent(screen.getByLabelText('Parâmetro 2 obrigatório'), 'valueChange', false);
  await label('Remover parâmetro 3');
  shows('Parâmetros (2)');

  type('Nome da variável', 'b', 1);
  await press('Cadastrar função');
  shows('Parâmetro duplicado: b.');
  type('Nome da variável', 'h', 1);
  type('Descrição (opcional)', 'Área do retângulo', 0);
  await press('Química');
  type('Tipo', '  ');

  userDataService.createCustomFunction.mockRejectedValueOnce({});
  await press('Cadastrar função');
  shows('Não foi possível salvar a função personalizada.');
  userDataService.createCustomFunction.mockResolvedValueOnce({ ...juros, id: 'f9', nome: 'Área' });
  await press('Cadastrar função');
  expect(userDataService.createCustomFunction).toHaveBeenLastCalledWith({
    nome: 'Área', descricao: 'Área do retângulo', categoria: 'quimica', tipo: 'formula', formula: 'b * h',
    parametros: [
      { nome: 'b', tipo: 'number', descricao: 'base', obrigatorio: true },
      { nome: 'h', tipo: 'number', obrigatorio: false },
    ],
  });
  hides('Cadastrar função');
  shows('Área');
});

test('validação na API: com variáveis, sem variáveis e inválida', async () => {
  await open([]);
  await press('+ Nova função personalizada');
  type('Fórmula', 'x + 1');
  userDataService.validateCustomFunction.mockResolvedValueOnce({ variaveisDetectadas: ['x'] });
  await press('Validar fórmula');
  shows('Variáveis: x');
  userDataService.validateCustomFunction.mockResolvedValueOnce({});
  await press('Validar fórmula');
  shows('sem variáveis');
  userDataService.validateCustomFunction.mockRejectedValueOnce({});
  await press('Validar fórmula');
  shows('Fórmula inválida.');
});

test('edição: preenche o formulário, cancela e salva atualizando a execução aberta', async () => {
  await open([ohm, { id: 'f3', parametros: 'x' }]);
  await label('Editar undefined');
  shows('Editar função');
  await press('Cancelar edição');
  hides('Editar função');

  await label('Executar Lei de Ohm');
  await label('Editar Lei de Ohm');
  expect(screen.getByLabelText('Nome da função').props.value).toBe('Lei de Ohm');
  type('Nome da função', 'Ohm revisado');
  userDataService.updateCustomFunction.mockResolvedValueOnce({ ...ohm, nome: 'Ohm revisado' });
  await press('Salvar alterações');
  expect(userDataService.updateCustomFunction).toHaveBeenCalledWith('f1', expect.objectContaining({ nome: 'Ohm revisado' }));
  shows('Executar: Ohm revisado');
});

test('execução: valida entradas, calcula, salva no histórico e conta os usos', async () => {
  await open();
  await label('Executar Lei de Ohm');
  await press('Calcular função');
  shows('Informe um valor numérico para "u".');
  type('u', 'abc');
  await press('Calcular função');
  shows('Valor inválido para "u"');
  type('u', '10,5');
  type('r', '2');

  userDataService.executeCustomFunction.mockRejectedValueOnce({});
  await press('Calcular função');
  shows('Não foi possível executar a função agora.');

  userDataService.executeCustomFunction.mockResolvedValueOnce({ resultado: 5.25, resultadoFormatado: '5,25', substituicao: '10.5 / 2', usos: 7 });
  await press('Calcular função');
  expect(userDataService.executeCustomFunction).toHaveBeenLastCalledWith('f1', { u: 10.5, r: 2 });
  expect(userDataService.saveHistory).toHaveBeenLastCalledWith({ tipo: 'FuncaoPersonalizada:Lei de Ohm', valores: 'u=10.5, r=2', resultado: '5,25' });
  shows('Substituição');
  shows('7 uso(s)');

  userDataService.executeCustomFunction.mockResolvedValueOnce({ resultado: 5 });
  userDataService.saveHistory.mockRejectedValueOnce({});
  await press('Calcular função');
  shows('não foi possível salvar no histórico');
  shows('8 uso(s)');
  await press('Fechar');
  hides('Executar: Lei de Ohm');
});

test('execução sem parâmetros, sem sessão e sem resultado', async () => {
  mockState.auth.user = null;
  await open([juros]);
  await label('Executar Juros');
  shows('não possui parâmetros');
  userDataService.executeCustomFunction.mockResolvedValueOnce({});
  await press('Calcular função');
  expect(userDataService.saveHistory).not.toHaveBeenCalled();
  shows('1 uso(s)');

  mockState.auth.user = { id: 'u' };
  screen.unmount();
  await open([juros]);
  await label('Executar Juros');
  userDataService.executeCustomFunction.mockResolvedValueOnce(undefined);
  userDataService.saveHistory.mockResolvedValue({});
  await press('Calcular função');
  expect(userDataService.saveHistory).toHaveBeenLastCalledWith({ tipo: 'FuncaoPersonalizada:Juros', valores: '1 + 1', resultado: '' });
});

test('exclusão: fecha formulário e execução da função removida; mostra erro', async () => {
  await open();
  await label('Executar Lei de Ohm');
  await label('Editar Lei de Ohm');
  await label('Excluir Lei de Ohm');
  userDataService.removeCustomFunction.mockRejectedValueOnce({});
  const excluir = () => act(async () => { await alerta.mock.calls.at(-1)[2][1].onPress(); });
  await excluir();
  shows('Não foi possível excluir.');
  await excluir();
  hides('Lei de Ohm');
  hides('Editar função');
  await label('Excluir Juros');
  await excluir();
  shows('Nenhuma função criada');
});

test('parâmetro id abre a função da lista ou busca a que não está nela', async () => {
  jest.useFakeTimers();
  mockState.params = { id: ['f1'] };
  await open();
  await act(async () => { jest.advanceTimersByTime(100); });
  shows('Executar: Lei de Ohm');
  screen.unmount();

  mockState.params = { id: 'f8' };
  userDataService.getCustomFunction.mockResolvedValueOnce({ ...juros, id: 'f8', nome: 'De fora' });
  await open([ohm]);
  await act(async () => { jest.advanceTimersByTime(100); });
  shows('Executar: De fora');
  screen.unmount();

  userDataService.getCustomFunction.mockRejectedValueOnce(new Error('sumiu'));
  await open([ohm]);
  hides('Executar:');
  screen.unmount();

  // Desmontar antes da resposta não atualiza a tela.
  let responder;
  userDataService.getCustomFunction.mockReturnValueOnce(new Promise((resolve) => { responder = resolve; }));
  const view = await open([ohm]);
  view.unmount();
  await act(async () => { responder({ ...juros, id: 'f8' }); });
  jest.useRealTimers();
});

test('casos de borda: parâmetros incompletos, função já listada e fechar durante o cálculo', async () => {
  await open([juros, { id: 'f4', nome: 'Torta', formula: 'x', parametros: [null, {}] }]);
  await label('Editar Juros');
  shows('Parâmetros (0)');
  await label('Editar Torta');
  shows('Parâmetros (2)');

  await label('Executar Juros');
  let responder;
  userDataService.executeCustomFunction.mockReturnValueOnce(new Promise((resolve) => { responder = resolve; }));
  await press('Calcular função');
  await press('Fechar');
  await act(async () => { responder({ resultado: 2 }); });
  hides('Executar:');
  screen.unmount();

  // A busca por um identificador antigo devolve uma função que já está na lista.
  mockState.params = { id: 'antigo' };
  userDataService.getCustomFunction.mockResolvedValueOnce(juros);
  await open([juros]);
  shows('Executar: Juros');
  expect(screen.getAllByLabelText('Excluir Juros')).toHaveLength(1);
});

test('salvar a edição sem função aberta não abre a execução', async () => {
  await open([juros]);
  await label('Editar Juros');
  userDataService.updateCustomFunction.mockResolvedValueOnce({ ...juros, nome: 'Juros II' });
  await press('Salvar alterações');
  hides('Executar:');
  shows('Juros II');
});
