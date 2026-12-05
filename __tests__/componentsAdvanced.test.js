// Cabeçalho, favoritos, cartão de resultado da MathAPI e componentes IoT.
import React from 'react';
import { Alert } from 'react-native';
import { render, screen, fireEvent, act } from '@testing-library/react-native';
import { MathApiResultCard, parseNumericInput } from '../src/components/MathApiResultCard';
import { Button, Choice, Panel, Field, MeasurementCard, IoTIndicators, pending } from '../src/components/iot/IoTComponents';
import * as pres from '../src/components/iot/presentation';

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
let mockUser = null;
jest.mock('../src/contexts/AuthContext', () => ({ useAuth: () => ({ user: mockUser }) }));
jest.mock('../src/contexts/IoTNotificationContext', () => ({ useIoTNotifications: () => ({ count: 2 }) }));
const mockFavorites = { isFavorited: jest.fn(() => false), toggleFavorite: jest.fn() };
jest.mock('../src/contexts/FavoritesContext', () => ({ useFavorites: () => mockFavorites }));
const { CeosHeader } = require('../src/components/CeosHeader');
const { FavoriteToggle } = require('../src/components/FavoriteToggle');

const pressAll = (root) => root.findAll((n) => typeof n.props?.onPress === 'function' && n.props.accessibilityRole === 'button').forEach((n) => { act(() => { n.props.onPress({ stopPropagation() {} }); }); });
const pressStyles = (root) => root.findAll((n) => typeof n.props?.style === 'function').forEach((n) => { n.props.style({ pressed: true }); n.props.style({ pressed: false }); });

afterEach(() => { jest.clearAllMocks(); mockUser = null; });

test('CeosHeader: voltar, menu para visitante e usuário, navegação', () => {
  render(<CeosHeader back />);
  fireEvent.press(screen.getByLabelText('Voltar'));
  expect(mockRouter.back).toHaveBeenCalled();
  for (const user of [null, { id: 'u' }]) {
    mockUser = user;
    const view = render(<CeosHeader />);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const labels = ['Matemática', 'Química', 'Física', 'Planos', ...(user ? ['Favoritos', 'Funções Personalizadas'] : [])];
    for (const label of labels) {
      fireEvent.press(view.getByLabelText('Abrir menu'));
      fireEvent.press(view.getByLabelText(label));
    }
    fireEvent.press(view.getByLabelText('Abrir menu'));
    fireEvent.press(view.getAllByLabelText('Central de ajuda').at(-1));
    fireEvent.press(view.getByLabelText('Abrir menu'));
    fireEvent.press(view.getByLabelText('Abrir menu'));
    pressAll(view.UNSAFE_root);
    expect(alert).toHaveBeenCalledWith('Planos', expect.any(String));
    view.unmount();
  }
  expect(mockRouter.push).toHaveBeenCalledWith('/faq');
  expect(mockRouter.replace).toHaveBeenCalledWith('/(app)');
});

describe('FavoriteToggle', () => {
  test('sem recurso não renderiza; visitante recebe convite para entrar', () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    render(<FavoriteToggle resourceId="" nome="x" />);
    const view = render(<FavoriteToggle resourceId="calc:a" nome="Área" compact />);
    fireEvent.press(screen.getByLabelText('Favoritar Área'));
    alert.mock.calls[0][2][1].onPress();
    expect(mockRouter.push).toHaveBeenCalledWith('/login');
    pressStyles(view.UNSAFE_root);
  });

  test('usuário favorita com descrição/metadados, remove e vê erro', async () => {
    mockUser = { id: 'u' };
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    let release;
    mockFavorites.toggleFavorite.mockImplementationOnce(() => new Promise((r) => { release = r; }));
    const view = render(<FavoriteToggle resourceId={5} nome="Área" descricao="d" metadata={{ a: 1 }} style={{ margin: 1 }} />);
    fireEvent.press(screen.getByLabelText('Favoritar Área'));
    pressStyles(view.UNSAFE_root);
    await act(async () => { view.UNSAFE_root.findAll((n) => typeof n.props?.onPress === 'function')[0].props.onPress(); });
    await act(async () => release());
    expect(mockFavorites.toggleFavorite).toHaveBeenCalledTimes(1);
    expect(mockFavorites.toggleFavorite.mock.calls[0][0]).toEqual({ resourceId: '5', resourceType: 'calculation', nome: 'Área', descricao: 'd', metadata: { a: 1 } });
    mockFavorites.isFavorited.mockReturnValue(true);
    mockFavorites.toggleFavorite.mockRejectedValueOnce(new Error(''));
    render(<FavoriteToggle resourceId="r" nome="Fav" resourceType="custom-function" />);
    await act(async () => { fireEvent.press(screen.getByLabelText('Remover Fav dos favoritos')); });
    expect(alert).toHaveBeenCalledWith('Favoritos', 'Não foi possível atualizar este favorito.');
    mockFavorites.toggleFavorite.mockRejectedValueOnce(new Error('Sem rede'));
    await act(async () => { fireEvent.press(screen.getByLabelText('Remover Fav dos favoritos')); });
    expect(alert).toHaveBeenLastCalledWith('Favoritos', 'Sem rede');
    mockFavorites.isFavorited.mockReturnValue(false);
  });
});

test('MathApiResultCard e parseNumericInput', () => {
  expect(parseNumericInput(2)).toBe(2);
  expect(parseNumericInput(Infinity)).toBeNull();
  expect(parseNumericInput({})).toBeNull();
  expect(parseNumericInput('  ')).toBeNull();
  expect(parseNumericInput(' 1,5 ')).toBe(1.5);
  expect(parseNumericInput('abc')).toBeNull();
  render(<MathApiResultCard result={null} />);
  const full = render(<MathApiResultCard result={{ resultado: 1.5, unidade: 'J', formula: 'Q = m·c·ΔT', substituicao: '1.5', passos: ['a 1.5'], interpretacao: 'calor 1.5', variaveis: { a: 1, b: null, c: { x: 1 } } }} badge={{ label: 'Exotérmico' }} />);
  expect(full.getByText('Unidade principal: J')).toBeTruthy();
  const custom = render(<MathApiResultCard title="R" result={{ resultado: '' }} badge={{ label: 'B', bg: 'red', color: 'white' }} variables={{ x: 2, y: '', z: undefined }} theme={{ color: 'a', soft: 'b', dark: 'c' }} />);
  expect(custom.getByText('B')).toBeTruthy();
  render(<MathApiResultCard result={{ resultado: null, passos: 'x' }} />);
});

test('componentes IoT', () => {
  expect(pending).toContain('QUEUED');
  const onPress = jest.fn();
  render(<Button onPress={onPress}>Ir</Button>);
  fireEvent.press(screen.getByText('Ir'));
  render(<Button onPress={onPress} disabled>Off</Button>);
  const choice = render(<Choice title="Simulador" detail="Wokwi" selected onPress={onPress} />);
  expect(choice.getByLabelText('Simulador. Wokwi')).toBeTruthy();
  render(<Choice title="Físico" selected={false} onPress={onPress} />);
  render(<Panel />);
  render(<Field label="Código" value="" onChangeText={onPress} />);
  const sensor = { sensorId: 't', nome: 'Temperatura', tipo: 'temperatura', unidade: 'C' };
  render(<MeasurementCard sensor={sensor} measurement={null} />);
  const collected = render(<MeasurementCard sensor={sensor} measurement={{ valor: 25, unidade: 'C', timestamp: '2026-01-01T00:00:00Z', metadata: { timestampOrigin: 'collectedAt' } }} />);
  expect(collected.getByText('Coletado no dispositivo')).toBeTruthy();
  render(<MeasurementCard sensor={sensor} measurement={{ valor: 25, unidade: 'C', timestamp: '2026-01-01T00:00:00Z' }} />);
  render(<IoTIndicators sensor={sensor} measurements={[]} />);
  render(<IoTIndicators sensor={sensor} measurements={[
    { _id: '1', sensorId: 't', unidade: 'C', valor: 20, timestamp: '2026-01-01T00:00:00Z' },
    { id: '2', sensorId: 't', unidade: 'C', valor: 30, timestamp: '2026-01-01T01:00:00Z' },
    { id: '3', sensorId: 't', unidade: 'F', valor: 30, timestamp: '2026-01-01T01:00:00Z' },
  ]} />);
  render(<IoTIndicators sensor={sensor} measurements={[{ id: '4', sensorId: 't', unidade: 'C', valor: 20, timestamp: '2026-01-01T00:00:00Z' }]} />);
});

test('presentation (igual ao Web)', () => {
  expect(pres.deviceStatus('ACTIVE')).toBe('Ativo');
  expect(pres.deviceStatus('X')).toBe('Estado não reconhecido');
  expect(pres.sensorType('umidade')).toBe('Umidade');
  expect(pres.sensorType('luz')).toBe('luz');
  expect(pres.measurementOrigin('READ_ONCE')).toBe('Medição solicitada');
  expect(pres.measurementOrigin('X')).toBe('Origem não reconhecida');
  expect(pres.measurementOrigin()).toBe('Envio do dispositivo');
  expect(pres.requestError('DEVICE_TIMEOUT')).toMatch('prazo');
  expect(pres.requestError('X')).toMatch('Não foi possível concluir');
  expect(pres.number(1.5)).toBe('1,5');
  expect(pres.number(NaN)).toBe('—');
  expect(pres.unit('C')).toBe('°C');
  expect(pres.unit('%')).toBe('%');
  expect(pres.date('2026-01-01T00:00:00Z')).not.toBe('Sem comunicação');
  expect(pres.date('')).toBe('Sem comunicação');
  expect(pres.date('x')).toBe('Sem comunicação');
  expect(pres.connectionStatus('CONECTADO')).toBe('Conectado');
  expect(pres.connectionStatus('X')).toBe('Estado desconhecido');
  expect(pres.reconnectHint('REVOGADO')).toMatch('reconectar');
  expect(pres.reconnectHint('X')).toBe('');
  expect(pres.formatPairingCode('abcd2345xyz')).toBe('ABCD-2345');
  expect(pres.formatPairingCode('ab')).toBe('AB');
  expect(pres.formatPairingCode()).toBe('');
  expect(pres.isPairingCodeComplete('ABCD2345')).toBe(true);
  const device = { sensores: [{ sensorId: 't', nome: 'Temp', tipo: 'temperatura' }] };
  expect(pres.sensorLabel(device, { sensorId: 't' })).toBe('Temp · Temperatura');
  expect(pres.sensorLabel(null, { sensorTipo: 'umidade' })).toBe('Umidade');
  expect(pres.pairingSelection({ reconnectable: [{ deviceId: 'a', nome: 'A' }], recognizedDeviceId: 'a' })).toEqual({ recognized: { deviceId: 'a', nome: 'A' }, target: 'a', nome: 'A' });
  expect(pres.pairingSelection({ nomeSugerido: 'Nova' })).toEqual({ recognized: null, target: '', nome: 'Nova' });
  expect(pres.pairingSelection(null)).toEqual({ recognized: null, target: '', nome: '' });
});
