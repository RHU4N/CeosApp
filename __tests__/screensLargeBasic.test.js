// Testes básicos das telas grandes (cobertura parcial, com limites por arquivo no package.json):
// renderizam, executam um cálculo/carregamento com o serviço simulado e exibem um erro.
import { mockState, resetMockState } from './helpers/screenMocks';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react-native';
import { mathService } from '../src/services/mathService';
import { userDataService } from '../src/services/userDataService';
import { iotService } from '../src/services/iotService';

const Termoquimica = require('../src/app/calculator/termoquimica').default;
const Estequiometria = require('../src/app/calculator/estequiometria').default;
const PontoDeOrvalho = require('../src/app/calculator/ponto-de-orvalho').default;
const IoT = require('../src/app/(app)/iot').default;
const CustomFunctions = require('../src/app/(app)/custom-functions').default;

const flush = () => act(async () => {});
const press = (text) => act(async () => { fireEvent.press(screen.getAllByText(text).at(-1)); });

beforeEach(() => resetMockState());

describe.each([
  ['termoquímica', Termoquimica, 'calculateThermochemistry'],
  ['estequiometria', Estequiometria, 'calculateStoichiometry'],
])('%s', (name, Screen, method) => {
  test('usa o exemplo, calcula e mostra erro da API', async () => {
    mockState.auth.user = { id: 'u' };
    userDataService.saveHistory.mockResolvedValue({});
    render(<Screen />);
    fireEvent.press(screen.getByLabelText('Ver fórmula e exemplo'));
    fireEvent.press(screen.getByText('Usar este exemplo'));
    mathService[method].mockResolvedValueOnce({ resultado: 10, unidade: 'kJ' });
    await press('Calcular');
    expect(mathService[method]).toHaveBeenCalledTimes(1);
    mathService[method].mockRejectedValueOnce(new Error('MathAPI indisponível'));
    await press('Calcular');
    expect(screen.getByText('MathAPI indisponível')).toBeTruthy();
    fireEvent.press(screen.getByText('Limpar campos'));
  });
});

test('ponto de orvalho: modo manual calcula e mostra erro da API', async () => {
  iotService.get.mockResolvedValue([]);
  render(<PontoDeOrvalho />);
  await flush();
  fireEvent.changeText(screen.getByLabelText('Temperatura (°C)'), '25');
  fireEvent.changeText(screen.getByLabelText('Umidade relativa (%)'), '60');
  mathService.calculateDewPoint.mockResolvedValueOnce({ resultado: 16.7, unidade: '°C' });
  await press('Calcular Ponto de Orvalho');
  expect(mathService.calculateDewPoint).toHaveBeenCalledTimes(1);
  mathService.calculateDewPoint.mockRejectedValueOnce(new Error('MathAPI indisponível'));
  await press('Calcular Ponto de Orvalho');
  expect(screen.getByText('MathAPI indisponível')).toBeTruthy();
});

test('IoT: carrega dispositivos e mostra erro de carregamento', async () => {
  mockState.auth.user = { id: 'u' };
  iotService.get.mockResolvedValue([]);
  iotService.measurements.mockResolvedValue({ items: [] });
  const view = render(<IoT />);
  await flush();
  expect(iotService.get).toHaveBeenCalledWith('/iot/devices');
  view.unmount();
  iotService.get.mockRejectedValue(new Error('IoT fora do ar'));
  render(<IoT />);
  await flush();
  expect(screen.getAllByText(/IoT fora do ar/).length).toBeGreaterThan(0);
});

test('funções personalizadas: carrega a lista e mostra erro de carregamento', async () => {
  mockState.auth.user = { id: 'u' };
  userDataService.getCustomFunctions.mockResolvedValueOnce([]);
  const view = render(<CustomFunctions />);
  await flush();
  expect(userDataService.getCustomFunctions).toHaveBeenCalled();
  expect(screen.getAllByText('Nenhuma função criada').length).toBeGreaterThan(0);
  view.unmount();
  userDataService.getCustomFunctions.mockRejectedValueOnce(new Error('Lista indisponível'));
  render(<CustomFunctions />);
  await flush();
  expect(screen.getAllByText(/Lista indisponível/).length).toBeGreaterThan(0);
});
