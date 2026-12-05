// Pareamento de dispositivo: origem, código, pré-visualização, reconexão, confirmação e erros.
import React from 'react';
import { Linking } from 'react-native';
import { render, screen, fireEvent, act } from '@testing-library/react-native';

const mockPost = jest.fn();
jest.mock('../src/services/iotService', () => ({ iotService: { post: (...args) => mockPost(...args) } }));
const { IoTPairDevice } = require('../src/components/iot/IoTPairDevice');

jest.setTimeout(30000);

const deferred = () => { let resolve; let reject; const promise = new Promise((res, rej) => { resolve = res; reject = rej; }); return { promise, resolve, reject }; };
const typeCode = (value) => fireEvent.changeText(screen.getByLabelText('Código exibido no dispositivo'), value);

beforeEach(() => { mockPost.mockReset(); jest.spyOn(Linking, 'openURL').mockResolvedValue(true); });

test('origem simulador/físico, código incompleto e erro na consulta', async () => {
  render(<IoTPairDevice onPaired={jest.fn()} />);
  fireEvent.press(screen.getByLabelText(/^Usar o simulador/));
  fireEvent.press(screen.getByText('Abrir a estação no Wokwi'));
  fireEvent.press(screen.getByLabelText(/^Tenho um dispositivo/));
  fireEvent.press(screen.getByText('Como preparar um ESP32'));
  expect(Linking.openURL).toHaveBeenCalledTimes(2);
  typeCode('ab');
  await act(async () => { fireEvent(screen.getByLabelText('Código exibido no dispositivo'), 'submitEditing'); });
  expect(mockPost).not.toHaveBeenCalled();
  typeCode('abcd2345');
  const lookup = deferred();
  mockPost.mockReturnValueOnce(lookup.promise);
  await act(async () => { fireEvent.press(screen.getByText('Continuar')); });
  expect(screen.getByText('Verificando…')).toBeTruthy();
  await act(async () => { fireEvent(screen.getByLabelText('Código exibido no dispositivo'), 'submitEditing'); });
  expect(mockPost).toHaveBeenCalledTimes(1);
  await act(async () => { lookup.reject(new Error('Código expirado')); });
  expect(screen.getByText('Código expirado')).toBeTruthy();
});

test('novo dispositivo: dados, nome vazio, confirmação e cancelamento', async () => {
  const onPaired = jest.fn();
  render(<IoTPairDevice onPaired={onPaired} />);
  typeCode('abcd2345');
  mockPost.mockResolvedValueOnce({ tipoDispositivo: 'ESP32', fabricante: 'Espressif', nomeSugerido: 'Estação', sensores: [{ sensorId: 't', nome: 'Temp', tipo: 'temperatura', unidade: 'C' }] });
  await act(async () => { fireEvent.press(screen.getByText('Continuar')); });
  expect(mockPost).toHaveBeenLastCalledWith('/iot/claims/lookup', { code: 'ABCD-2345' });
  expect(screen.getByText('Confirmar dispositivo')).toBeTruthy();
  expect(screen.getByText('Modelo: ESP32')).toBeTruthy();
  expect(screen.getByText('Fabricante: Espressif')).toBeTruthy();
  fireEvent.press(screen.getByText('Cancelar'));
  expect(screen.getByText('Adicionar dispositivo')).toBeTruthy();
  mockPost.mockResolvedValueOnce({ sensores: [] });
  await act(async () => { fireEvent.press(screen.getByText('Continuar')); });
  expect(screen.getByText('Modelo: Não informado')).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByText('Associar dispositivo')); });
  expect(mockPost).toHaveBeenCalledTimes(2);
  fireEvent.changeText(screen.getByLabelText('Nome do dispositivo'), 'Sala');
  mockPost.mockRejectedValueOnce(new Error('Falha ao associar'));
  await act(async () => { fireEvent.press(screen.getByText('Associar dispositivo')); });
  expect(screen.getByText('Falha ao associar')).toBeTruthy();
  const confirm = deferred();
  mockPost.mockReturnValueOnce(confirm.promise);
  await act(async () => { fireEvent.press(screen.getByText('Associar dispositivo')); });
  expect(screen.getByText('Associando…')).toBeTruthy();
  // Toque duplo durante o envio: o botão está desabilitado, mas o manipulador também se protege.
  const busyButton = screen.UNSAFE_root.findAll((n) => n.props?.accessibilityRole === 'button' && n.props.disabled === true && typeof n.props.onPress === 'function')[0];
  await act(async () => { busyButton.props.onPress(); });
  await act(async () => { confirm.resolve({ deviceId: 'novo' }); });
  expect(mockPost).toHaveBeenLastCalledWith('/iot/claims/confirm', { code: 'ABCD-2345', nome: 'Sala' });
  expect(onPaired).toHaveBeenCalledWith({ deviceId: 'novo' });
});

test('dispositivo reconhecido: reconectar, trocar para novo e voltar', async () => {
  const onPaired = jest.fn();
  render(<IoTPairDevice onPaired={onPaired} />);
  typeCode('abcd2345');
  mockPost.mockResolvedValueOnce({ modelo: 'Estação', recognizedDeviceId: 'd1', reconnectable: [{ deviceId: 'd1', nome: 'Varanda' }], sensores: [] });
  await act(async () => { fireEvent.press(screen.getByText('Continuar')); });
  expect(screen.getByText('Dispositivo reconhecido')).toBeTruthy();
  expect(screen.getByText('Reconectar dispositivo')).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Adicionar como um novo dispositivo'));
  expect(screen.getByText('Associar dispositivo')).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Reconectar “Varanda”. Mantém o histórico'));
  mockPost.mockResolvedValueOnce({ deviceId: 'd1' });
  await act(async () => { fireEvent.press(screen.getByText('Reconectar dispositivo')); });
  expect(mockPost).toHaveBeenLastCalledWith('/iot/claims/confirm', { code: 'ABCD-2345', nome: 'Varanda', deviceId: 'd1' });
});

test('reconexão sem nome sugerido', async () => {
  render(<IoTPairDevice onPaired={jest.fn()} />);
  typeCode('abcd2345');
  mockPost.mockResolvedValueOnce({ reconnectable: [{ deviceId: 'd1', nome: 'Varanda' }], sensores: [] });
  await act(async () => { fireEvent.press(screen.getByText('Continuar')); });
  expect(screen.getByText('Confirmar dispositivo')).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Adicionar como um novo dispositivo'));
  expect(screen.getByLabelText('Nome do dispositivo').props.value).toBe('');
});
