// Lista de calculadoras: filtros por área, busca, atalho de funções e itens "em breve".
import { mockState, resetMockState, pressStyles } from './helpers/screenMocks';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { calculators } from '../src/constants/calculatorCatalog';

const Calculators = require('../src/app/(app)/calculators').default;

beforeEach(() => resetMockState());

test('todas as áreas: filtros, atalho de funções para visitante e abertura', () => {
  const view = render(<Calculators />);
  expect(screen.getAllByText('Ambiente de Estudo').length).toBeGreaterThan(0);
  expect(screen.getByText('Requer login')).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Filtrar: todas as áreas'));
  fireEvent.press(screen.getByLabelText('Filtrar: Química'));
  expect(mockState.router.setParams.mock.calls).toEqual([[{ area: '' }], [{ area: 'quimica' }]]);
  fireEvent.press(screen.getByText('Funções Personalizadas'));
  fireEvent.press(screen.getByLabelText(/^Função\./));
  expect(mockState.router.push.mock.calls.map((c) => c[0])).toEqual(['/(app)/custom-functions', '/calculator/funcao']);
  pressStyles(view.UNSAFE_root);
});

test('busca sem acento por subárea, pelo atalho e sem resultados', () => {
  mockState.auth.user = { id: 'u' };
  render(<Calculators />);
  expect(screen.getByText('Minha conta')).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText('Buscar calculadora'), '  TERMOLOGIA ');
  expect(screen.getByText('Termologia')).toBeTruthy();
  expect(screen.queryByText('Funções Personalizadas')).toBeNull();
  fireEvent.changeText(screen.getByLabelText('Buscar calculadora'), 'formulas proprias');
  expect(screen.getByText('Funções Personalizadas')).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText('Buscar calculadora'), 'xyz inexistente');
  expect(screen.getByText('Nenhuma calculadora encontrada')).toBeTruthy();
});

test('área selecionada (parâmetro em lista), atalho só em Matemática', () => {
  mockState.params = { area: ['fisica'] };
  const view = render(<Calculators />);
  expect(screen.getAllByText('Física').length).toBeGreaterThan(1);
  expect(screen.queryByText('Funções Personalizadas')).toBeNull();
  expect(screen.getByLabelText('Filtrar: Física').props.accessibilityState.selected).toBe(true);
  mockState.params = { area: 'matematica' };
  view.rerender(<Calculators />);
  expect(screen.getByText('Funções Personalizadas')).toBeTruthy();
});

test('item sem rota própria e item "em breve" desabilitado', () => {
  const extras = [
    { key: 'novo', area: 'quimica', title: 'Nova ferramenta', detail: 'Sem rota', image: 1 },
    { key: 'futuro', area: 'quimica', title: 'Futura', detail: 'Ainda não', image: 1, disabled: true, subarea: 'Orgânica' },
  ];
  calculators.push(...extras);
  try {
    mockState.params = { area: 'quimica' };
    const view = render(<Calculators />);
    fireEvent.press(screen.getByLabelText('Nova ferramenta. Sem rota'));
    expect(mockState.router.push).toHaveBeenCalledWith('/calculator/novo');
    expect(screen.getByLabelText('Futura. Ainda não. Em breve')).toBeTruthy();
    expect(screen.getByText('Em breve')).toBeTruthy();
    pressStyles(view.UNSAFE_root);
  } finally {
    calculators.splice(calculators.length - extras.length, extras.length);
  }
});
