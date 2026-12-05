// Calculadora de matrizes e tela de favoritos.
import { mockState, resetMockState, pressStyles } from './helpers/screenMocks';
import React from 'react';
import { Alert } from 'react-native';
import { render, screen, fireEvent, act } from '@testing-library/react-native';
import { mathService } from '../src/services/mathService';
import { userDataService } from '../src/services/userDataService';
import { ChoiceChips } from '../src/components/ChoiceChips';
import * as catalog from '../src/constants/calculatorCatalog';

const Matrizes = require('../src/app/calculator/matrizes').default;
const Favorites = require('../src/app/(app)/favorites').default;

const flush = () => act(async () => {});
const lastAlertButton = (alert, text) => alert.mock.calls.at(-1)[2].find((b) => b.text === text);
const cell = (matrix, row, column) => screen.getByLabelText(`Matriz ${matrix}, linha ${row}, coluna ${column}`);
const fillMatrix = (matrix, rows, columns, value = '1') => {
  for (let r = 1; r <= rows; r += 1) for (let c = 1; c <= columns; c += 1) fireEvent.changeText(cell(matrix, r, c), value);
};
const calculate = () => act(async () => { fireEvent.press(screen.getByText('Calcular')); });

beforeEach(() => resetMockState());

describe('matrizes', () => {
  test('validações, exemplo, cálculo salvo no histórico e falhas', async () => {
    mockState.auth.user = { id: 'u' };
    const view = render(<Matrizes />);
    fireEvent.press(screen.getAllByText('Céos').find((n) => n.props.onPress));
    fireEvent.press(screen.getAllByText('Matemática').find((n) => n.props.onPress));
    expect(mockState.router.replace.mock.calls.map((c) => c[0])).toEqual(['/(app)', '/(app)/calculators?area=matematica']);
    await calculate();
    expect(screen.getByText('Preencha todas as células das matrizes com números válidos.')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('Linhas A'), '3');
    fireEvent.changeText(screen.getByLabelText('Colunas A'), 'abc');
    fireEvent.changeText(screen.getByLabelText('Linhas B'), '20');
    fireEvent.changeText(screen.getByLabelText('Colunas B'), '0');
    expect(screen.getByLabelText('Linhas B').props.value).toBe('8');
    fireEvent.changeText(screen.getByLabelText('Linhas B'), '2');
    fireEvent.changeText(screen.getByLabelText('Colunas B'), '2');
    fireEvent.changeText(screen.getByLabelText('Colunas A'), '2');
    fillMatrix('A', 3, 2);
    fillMatrix('B', 2, 2);
    await calculate();
    expect(screen.getByText('Para esta operação, as matrizes precisam ter a mesma dimensão.')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('Linhas A'), '2');
    fireEvent.changeText(screen.getByLabelText('Colunas A'), '3');
    fillMatrix('A', 2, 3);
    await calculate();
    expect(screen.getByText('Para esta operação, as matrizes precisam ter a mesma dimensão.')).toBeTruthy();
    act(() => { view.UNSAFE_getByType(ChoiceChips).props.onChange('multiplicacao'); });
    expect(screen.getByText('Para multiplicar, as colunas de A devem ser iguais às linhas de B.')).toBeTruthy();
    await calculate();
    expect(screen.getByText('Para multiplicar, as colunas de A precisam ser iguais às linhas de B.')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Ver fórmula e exemplo'));
    fireEvent.press(screen.getByText('Usar este exemplo'));
    expect(cell('A', 2, 2).props.value).toBe('4');
    mathService.calculateMatrix.mockResolvedValueOnce({ matriz: [[19, 22], [43, 50]] });
    userDataService.saveHistory.mockResolvedValueOnce({});
    await calculate();
    expect(screen.getByText('50')).toBeTruthy();
    expect(userDataService.saveHistory).toHaveBeenCalledWith(expect.objectContaining({ tipo: 'Matrizes: multiplicacao' }));
    mathService.calculateMatrix.mockResolvedValueOnce({ matriz: [[1]] });
    userDataService.saveHistory.mockRejectedValueOnce(new Error('Histórico cheio'));
    await calculate();
    expect(screen.getByText('Histórico cheio')).toBeTruthy();
    mathService.calculateMatrix.mockResolvedValueOnce({ matriz: [[1]] });
    userDataService.saveHistory.mockRejectedValueOnce(new Error(''));
    await calculate();
    expect(screen.getByText('A matriz foi calculada, mas não foi possível salvá-la no histórico.')).toBeTruthy();
    mathService.calculateMatrix.mockResolvedValueOnce(undefined);
    await calculate();
    expect(screen.getByText('A API não retornou uma matriz válida.')).toBeTruthy();
    mathService.calculateMatrix.mockRejectedValueOnce(new Error(''));
    await calculate();
    expect(screen.getByText('Não foi possível calcular a matriz agora.')).toBeTruthy();
    fireEvent.press(screen.getByText('Limpar campos'));
    expect(cell('A', 1, 1).props.value).toBe('');
  });

  test('visitante calcula sem salvar; catálogo sem a calculadora', async () => {
    const spy = jest.spyOn(catalog, 'getCalculatorByKey').mockReturnValue(undefined);
    const view = render(<Matrizes />);
    spy.mockRestore();
    fireEvent.press(screen.getByLabelText('Ver fórmula e exemplo'));
    fireEvent.press(screen.getByText('Usar este exemplo'));
    mathService.calculateMatrix.mockResolvedValueOnce({ matriz: [[6, 8], [10, 12]] });
    await calculate();
    expect(userDataService.saveHistory).not.toHaveBeenCalled();
    act(() => { view.UNSAFE_getByType(ChoiceChips).props.onChange('subtracao'); });
    pressStyles(view.UNSAFE_root);
  });
});

describe('favoritos', () => {
  const items = [
    { id: '1', resourceType: 'calculation', resourceId: 'calc:matematica:funcao', nome: 'Funções', descricao: 'Lineares' },
    { id: '2', resourceType: 'calculation', resourceId: 'calc:removida', nome: 'Antiga' },
    { id: '3', resourceType: 'custom-function', resourceId: 'f1', nome: 'Minha f' },
    { id: '4', resourceType: 'iot-device', resourceId: 'd1', nome: 'Estação' },
    { id: '5', resourceType: 'outro', resourceId: 'x', nome: 'Estranho' },
  ];
  beforeEach(() => {
    mockState.favorites.refreshFavorites = jest.fn().mockResolvedValue();
    mockState.favorites.removeFavoriteById = jest.fn().mockResolvedValue();
    mockState.favorites.loading = false;
    mockState.favorites.error = '';
  });

  test('carregando sem itens e lista vazia com erro do contexto', async () => {
    mockState.favorites.loading = true;
    mockState.favorites.refreshFavorites.mockRejectedValueOnce(new Error('falhou'));
    const view = render(<Favorites />);
    expect(screen.getByText('Carregando favoritos...')).toBeTruthy();
    await flush();
    mockState.favorites.loading = false;
    mockState.favorites.error = 'Erro do contexto';
    view.rerender(<Favorites />);
    expect(screen.getByText('Nada favoritado ainda')).toBeTruthy();
    expect(screen.getByText('Erro do contexto')).toBeTruthy();
    expect(mockState.favorites.refreshFavorites).toHaveBeenCalledWith({ silent: false });
  });

  test('abre cada tipo de recurso, atualiza e remove (com falhas)', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockState.favorites.favorites = items;
    mockState.favorites.loading = true;
    const view = render(<Favorites />);
    await flush();
    expect(mockState.favorites.refreshFavorites).toHaveBeenCalledWith({ silent: true });
    expect(screen.getByText('Lineares')).toBeTruthy();
    expect(screen.getByText('outro')).toBeTruthy();
    for (const item of items) fireEvent.press(screen.getByLabelText(`Abrir ${item.nome}`));
    expect(mockState.router.push.mock.calls.map((c) => c[0])).toEqual([
      '/calculator/funcao',
      { pathname: '/(app)/custom-functions', params: { id: 'f1' } },
      '/(app)/iot',
    ]);
    expect(alert.mock.calls.map((c) => c[0])).toEqual(['Calculadora não encontrada', 'Recurso não suportado']);

    const refresh = () => act(async () => { view.UNSAFE_root.findAll((n) => typeof n.props?.onRefresh === 'function')[0].props.onRefresh(); });
    await refresh();
    mockState.favorites.refreshFavorites.mockRejectedValueOnce(new Error('Sem rede'));
    await refresh();
    expect(screen.getByText('Sem rede')).toBeTruthy();
    mockState.favorites.refreshFavorites.mockRejectedValueOnce(undefined);
    await refresh();
    expect(screen.getByText('Não foi possível carregar seus favoritos.')).toBeTruthy();

    fireEvent.press(screen.getByLabelText('Remover Funções dos favoritos'));
    await act(async () => { await lastAlertButton(alert, 'Remover').onPress(); });
    expect(mockState.favorites.removeFavoriteById).toHaveBeenCalledWith('1');
    mockState.favorites.removeFavoriteById.mockRejectedValueOnce(new Error('Falha ao remover'));
    fireEvent.press(screen.getByLabelText('Remover Estação dos favoritos'));
    await act(async () => { await lastAlertButton(alert, 'Remover').onPress(); });
    expect(screen.getByText('Falha ao remover')).toBeTruthy();
    mockState.favorites.removeFavoriteById.mockRejectedValueOnce(undefined);
    await act(async () => { await lastAlertButton(alert, 'Remover').onPress(); });
    expect(screen.getByText('Não foi possível remover o favorito.')).toBeTruthy();
  });
});
