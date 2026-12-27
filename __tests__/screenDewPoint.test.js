// Ponto de orvalho: modo manual, modo IoT, leitura sob demanda (READ_ONCE) e saída da tela.
import { mockState, resetMockState, pressStyles } from './helpers/screenMocks';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react-native';
import { mathService } from '../src/services/mathService';
import { iotService } from '../src/services/iotService';
import { userDataService } from '../src/services/userDataService';
import * as catalog from '../src/constants/calculatorCatalog';

const Screen = require('../src/app/calculator/ponto-de-orvalho').default;

const flush = () => act(async () => {});
const press = async (text, index = -1) => {
  await act(async () => { fireEvent.press(screen.getAllByText(text).at(index)); });
  await flush();
};
const type = (name, value) => fireEvent.changeText(screen.getByLabelText(name), value);
const shows = (text) => expect(screen.getAllByText(text, { exact: false }).length).toBeGreaterThan(0);
const hidden = (text) => expect(screen.queryAllByText(text, { exact: false })).toHaveLength(0);

const TEMP = 'Temperatura (°C)';
const UMID = 'Umidade relativa (%)';
const CALCULAR = 'Calcular Ponto de Orvalho';
const LER = 'Solicitar nova leitura (READ_ONCE)';
const COM_LEITURA = 'Calcular com esta leitura IoT';

const measurement = (eventId, tipo, valor, extra = {}) => ({
  deviceId: 'd1',
  sensorId: tipo === 'temperatura' ? 'dht22-t' : 'dht22-u',
  sensorTipo: tipo,
  unidade: tipo === 'temperatura' ? 'C' : '%',
  valor,
  timestamp: new Date().toISOString(),
  metadata: { eventId },
  ...extra,
});
const par = (eventId, extra) => [measurement(eventId, 'temperatura', 25, extra), measurement(eventId, 'umidade', 60, extra)];
const antigo = { timestamp: '2020-01-01T00:00:00Z' };

const ativo = {
  deviceId: 'd1',
  nome: 'Estação',
  status: 'ACTIVE',
  capacidades: { supportsOnDemand: true },
  sensores: [
    { sensorId: 'dht22-t', tipo: 'temperatura', unidade: 'C' },
    { sensorId: 'bmp', nome: 'BMP280', tipo: 'pressao', unidade: 'hPa' },
    { nome: 'DHT22 externo', tipo: 'umidade', unidade: '%' },
  ],
};
const semNome = { deviceId: 'd2', status: 'REVOKED' };

const defer = () => {
  let resolve;
  let reject;
  const promise = new Promise((ok, fail) => { resolve = ok; reject = fail; });
  return { promise, resolve, reject };
};

let data;
function serve(overrides = {}) {
  data = { devices: [ativo, semNome], rows: par('evento-novo'), request: { status: 'COMPLETED', resultEventId: 'evento-lido' }, event: par('evento-lido'), ...overrides };
  iotService.get.mockImplementation(async (url) => {
    if (url === '/iot/devices') return data.devices;
    if (url.startsWith('/iot/requests/')) return data.request;
    return data.event;
  });
  iotService.measurements.mockImplementation(async () => ({ data: data.rows }));
  iotService.post.mockResolvedValue({ requestId: 'r1', status: 'QUEUED' });
}

async function openIoT(overrides) {
  mockState.auth.user = { id: 'u' };
  serve(overrides);
  const view = render(<Screen />);
  await press('Modo IoT');
  await flush();
  return view;
}

// Avança o intervalo de consulta da solicitação.
const tick = () => act(async () => { await jest.advanceTimersByTimeAsync(2000); });

beforeEach(() => {
  resetMockState();
  jest.useFakeTimers();
  mathService.calculateDewPoint.mockResolvedValue({ resultado: 16.7, temperatura: 25, umidadeRelativa: 60, pontoOrvalho: 16.7, pontoOrvalhoPreciso: 16.69, diferencaOrvalho: 8.3, origem: 'manual', constantes: { a: 17.62, b: 243.12 } });
  userDataService.saveHistory.mockResolvedValue({});
});
afterEach(() => { jest.useRealTimers(); });

test('modo manual: navegação, validação, exemplo, limpeza e resultado', async () => {
  const view = render(<Screen />);
  for (const node of screen.getAllByText('Céos')) await act(async () => { fireEvent.press(node); });
  await press('Física', 0);
  await press('Termologia', 0);
  for (const to of ['/(app)', '/(app)/calculators?area=fisica']) expect(mockState.router.replace).toHaveBeenCalledWith(to);

  await press(CALCULAR);
  shows('temperatura numérica válida');
  type(TEMP, '25');
  type(UMID, '60');
  await press(CALCULAR);
  expect(mathService.calculateDewPoint).toHaveBeenLastCalledWith({ temperatura: 25, umidadeRelativa: 60, origem: 'manual' });
  shows('Origem: Manual');
  shows('Constantes de Magnus');
  expect(userDataService.saveHistory).not.toHaveBeenCalled();
  pressStyles(view.UNSAFE_root);

  await press('Limpar campos');
  hidden('Origem: Manual');
  await press('Ver fórmula e exemplo');
  await press('Usar este exemplo');
  mathService.calculateDewPoint.mockResolvedValueOnce({ resultado: 9.56, origem: 'iot' });
  await press(CALCULAR);
  shows('Origem: Sensor IoT');
  hidden('Constantes de Magnus');

  mathService.calculateDewPoint.mockRejectedValueOnce({});
  await press(CALCULAR);
  shows('Não foi possível calcular o ponto de orvalho.');
  mathService.calculateDewPoint.mockRejectedValueOnce(new Error('API fora'));
  await press(CALCULAR);
  shows('API fora');
});

test('com sessão salva no histórico e avisa quando não consegue', async () => {
  mockState.auth.user = { id: 'u' };
  render(<Screen />);
  type(TEMP, '25');
  type(UMID, '60');
  mathService.calculateDewPoint.mockResolvedValueOnce(undefined);
  await press(CALCULAR);
  expect(userDataService.saveHistory).toHaveBeenLastCalledWith(expect.objectContaining({ tipo: 'Fisica:Termologia:PontoDeOrvalho', valores: 'T=25°C, UR=60%, origem=manual' }));
  userDataService.saveHistory.mockRejectedValueOnce({});
  await press(CALCULAR);
  shows('não foi possível salvar no histórico');
  userDataService.saveHistory.mockRejectedValueOnce(new Error('cota cheia'));
  await press(CALCULAR);
  shows('cota cheia');
});

test('sem item no catálogo usa o identificador fixo do favorito', () => {
  jest.spyOn(catalog, 'getCalculatorByKey').mockReturnValueOnce(undefined);
  render(<Screen />);
  shows('Favoritar');
});

test('modo IoT sem sessão oferece login ou modo manual', async () => {
  render(<Screen />);
  await press('Modo IoT');
  await press('Entrar na conta');
  expect(mockState.router.push).toHaveBeenCalledWith('/login');
  await press('Usar Modo Manual');
  shows(CALCULAR);
  expect(iotService.get).not.toHaveBeenCalled();
});

test('lista de dispositivos: erro, resposta inválida, vazio e atualização', async () => {
  mockState.auth.user = { id: 'u' };
  iotService.get.mockRejectedValueOnce({}).mockRejectedValueOnce(new Error('rede caiu')).mockResolvedValue(null);
  render(<Screen />);
  await press('Modo IoT');
  shows('Nenhum dispositivo IoT vinculado');
  await press('Atualizar');
  await press('Atualizar');
  const pendente = defer();
  iotService.get.mockReturnValueOnce(pendente.promise);
  await press('Atualizar');
  shows('Atualizando...');
  await act(async () => { pendente.resolve([]); });
  await press('Ir para Modo Manual');
  shows(CALCULAR);
});

test('atualizar mantém o dispositivo escolhido e troca quando ele some', async () => {
  const view = await openIoT();
  shows('DHT22 preferencial');
  await press('undefined', 0).catch(() => {});
  await act(async () => { fireEvent.press(screen.getAllByRole('radio').at(-1)); });
  await flush();
  shows('Estado: Revogado');
  shows('não aceita leitura remota');
  await press('Atualizar');
  shows('Estado: Revogado');
  data.devices = [ativo];
  await press('Atualizar');
  shows('Estado: Ativo');
  data.devices = [{ nome: 'Sem identificador' }];
  await press('Atualizar');
  hidden('Sensores disponíveis');
  pressStyles(view.UNSAFE_root);
});

test('eventos: estados, seleção, cálculo com a leitura e erro ao carregar', async () => {
  const rows = [
    ...par('evento-recente'),
    ...par('evento-antigo', antigo),
    measurement('evento-incompleto', 'temperatura', 20, antigo),
  ];
  await openIoT({ rows });
  shows('Recente');
  shows('Antigo (> 15 min)');
  shows('Incompleto / inválido');
  shows('(DHT22)');

  await press(COM_LEITURA);
  expect(mathService.calculateDewPoint).toHaveBeenLastCalledWith({ temperatura: 25, umidadeRelativa: 60, origem: 'iot' });
  expect(userDataService.saveHistory.mock.calls.at(-1)[0].valores).toContain('device=Estação, eventId=evento-recente');

  await press('evento-a', 0).catch(() => {});
  await act(async () => { fireEvent.press(screen.getByText(/evento-a/)); });
  shows('Medição antiga');
  await act(async () => { fireEvent.press(screen.getByText(/evento-i/)); });
  shows('Cálculo bloqueado');

  iotService.measurements.mockRejectedValueOnce({});
  await act(async () => { fireEvent.press(screen.getAllByRole('radio').at(-1)); });
  await flush();
  shows('Não foi possível carregar as medições do dispositivo.');
  shows('Sensores: ');
});

test('leitura sem sensor identificado e dispositivo sem nome', async () => {
  const rows = [
    measurement('evento-vazio', 'pressao', 900, { deviceId: 'd2', sensorId: 'bmp' }),
  ];
  await openIoT({ devices: [semNome], rows });
  shows('Não identificados');
  shows('Dispositivo: d2');

  const chip = async () => {
    await act(async () => { fireEvent.press(screen.getAllByRole('radio').filter((r) => r.props.accessibilityState.selected === false).at(-1)); });
    await flush();
  };
  // Vai para o outro dispositivo e volta para o sem nome, primeiro com erro na consulta.
  data.devices = [semNome, ativo];
  await press('Atualizar');
  await chip();
  data.rows = par('evento-d2', { deviceId: 'd2' }).map((m, i) => ({ ...m, sensorId: `s${i}` }));
  iotService.measurements.mockRejectedValueOnce(new Error('sem medições agora'));
  await chip();
  shows('sem medições agora');
  await press('Tentar novamente');
  await press(COM_LEITURA);
  expect(userDataService.saveHistory.mock.calls.at(-1)[0].valores).toContain('device=d2');
  iotService.measurements.mockResolvedValueOnce(undefined);
  await chip();
  shows('Nenhuma leitura agrupada');
});

test('leitura sob demanda: consulta até concluir e calcula', async () => {
  await openIoT();
  data.request = { status: 'MEASURING' };
  await press(LER);
  expect(iotService.post).toHaveBeenLastCalledWith('/iot/devices/d1/requests', {}, expect.any(String));
  await tick();
  data.request = { status: 'COMPLETED', resultEventId: 'evento-lido' };
  await tick();
  expect(iotService.get).toHaveBeenCalledWith('/iot/events/evento-lido');
  expect(userDataService.saveHistory.mock.calls.at(-1)[0].valores).toContain('eventId=evento-lido');
  shows(LER);
});

test('leitura sob demanda: chave de idempotência sem crypto.randomUUID', async () => {
  const original = globalThis.crypto;
  Object.defineProperty(globalThis, 'crypto', { configurable: true, value: undefined });
  await openIoT({ devices: [{ ...ativo, nome: '', sensores: undefined }] });
  iotService.post.mockResolvedValueOnce({ requestId: 'r1', status: 'COMPLETED', resultEventId: 'evento-lido' });
  await press(LER);
  expect(iotService.post.mock.calls.at(-1)[2]).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(userDataService.saveHistory.mock.calls.at(-1)[0].valores).toContain('device=d1');
  Object.defineProperty(globalThis, 'crypto', { configurable: true, value: original });
});

test.each([
  ['sem identificador', { status: 'QUEUED' }, 'não retornou o identificador'],
  ['código de erro', { requestId: 'r1', status: 'FAILED', errorCode: 'DEVICE_OFFLINE' }, 'Dispositivo offline.'],
  ['estado conhecido', { requestId: 'r1', status: 'EXPIRED' }, 'Expirado'],
  ['estado desconhecido', { requestId: 'r1', status: 'OUTRO' }, 'A solicitação não foi concluída.'],
  ['sem evento', { requestId: 'r1', status: 'COMPLETED' }, 'sem evento associado'],
])('leitura sob demanda com falha: %s', async (_nome, created, message) => {
  await openIoT();
  iotService.post.mockResolvedValueOnce(created);
  await press(LER);
  shows(message);
});

test('falha na leitura: tentar de novo, evento inválido e saída para o manual', async () => {
  await openIoT();
  iotService.post.mockRejectedValueOnce({});
  await press(LER);
  shows('Não foi possível obter a leitura do dispositivo IoT.');
  data.event = null;
  iotService.post.mockResolvedValueOnce({ requestId: 'r1', status: 'COMPLETED', resultEventId: 'evento-lido' });
  await press('Tentar novamente');
  expect(iotService.post).toHaveBeenCalledTimes(2);
  expect(mathService.calculateDewPoint).not.toHaveBeenCalled();
  await press('Ir para Modo Manual');
  shows(CALCULAR);
});

test('leitura que não termina no tempo de espera', async () => {
  await openIoT();
  data.request = { status: 'PROCESSING' };
  await press(LER);
  for (let i = 0; i < 90; i += 1) await tick();
  shows('dentro do tempo de espera');
});

// Sair da tela em cada espera não pode atualizar estado nem seguir o fluxo.
const settle = (pendente, outcome, value) => act(async () => { pendente[outcome](value); });

test.each([['resolve', { resultado: 1 }], ['reject', new Error('x')]])('sai da tela durante o cálculo (%s)', async (outcome, value) => {
  const pendente = defer();
  mathService.calculateDewPoint.mockReturnValueOnce(pendente.promise);
  const view = render(<Screen />);
  type(TEMP, '25');
  type(UMID, '60');
  await press(CALCULAR);
  view.unmount();
  await settle(pendente, outcome, value);
  expect(userDataService.saveHistory).not.toHaveBeenCalled();
});

test('sai da tela enquanto o histórico é salvo', async () => {
  const pendente = defer();
  userDataService.saveHistory.mockReturnValueOnce(pendente.promise);
  mockState.auth.user = { id: 'u' };
  const view = render(<Screen />);
  type(TEMP, '25');
  type(UMID, '60');
  await press(CALCULAR);
  view.unmount();
  await settle(pendente, 'reject', new Error('x'));
});

test.each([['resolve', []], ['reject', new Error('x')]])('sai da tela carregando dispositivos (%s)', async (outcome, value) => {
  const pendente = defer();
  mockState.auth.user = { id: 'u' };
  iotService.get.mockReturnValueOnce(pendente.promise);
  const view = render(<Screen />);
  await press('Modo IoT');
  view.unmount();
  await settle(pendente, outcome, value);
  expect(iotService.measurements).not.toHaveBeenCalled();
});

test.each([['resolve', { data: [] }], ['reject', new Error('x')]])('sai da tela carregando medições (%s)', async (outcome, value) => {
  const pendente = defer();
  mockState.auth.user = { id: 'u' };
  serve();
  iotService.measurements.mockReturnValueOnce(pendente.promise);
  const view = render(<Screen />);
  await press('Modo IoT');
  view.unmount();
  await settle(pendente, outcome, value);
});

test.each([['resolve', { requestId: 'r1', status: 'QUEUED' }], ['reject', new Error('x')]])('sai da tela ao enviar a solicitação (%s)', async (outcome, value) => {
  const view = await openIoT();
  const pendente = defer();
  iotService.post.mockReturnValueOnce(pendente.promise);
  await press(LER);
  view.unmount();
  await settle(pendente, outcome, value);
  expect(iotService.get).toHaveBeenCalledTimes(1);
});

test('sai da tela durante o intervalo de consulta', async () => {
  const view = await openIoT();
  await press(LER);
  view.unmount();
  await tick();
  expect(iotService.get).toHaveBeenCalledTimes(1);
});

test('sai da tela durante a consulta da solicitação', async () => {
  const view = await openIoT();
  await press(LER);
  const pendente = defer();
  iotService.get.mockReturnValueOnce(pendente.promise);
  await tick();
  view.unmount();
  await settle(pendente, 'resolve', { status: 'COMPLETED', resultEventId: 'e' });
  expect(iotService.get).not.toHaveBeenCalledWith('/iot/events/e');
});

test.each(['evento', 'medições'])('sai da tela carregando %s da leitura', async (etapa) => {
  const view = await openIoT();
  iotService.post.mockResolvedValueOnce({ requestId: 'r1', status: 'COMPLETED', resultEventId: 'evento-lido' });
  const pendente = defer();
  (etapa === 'evento' ? iotService.get : iotService.measurements).mockReturnValueOnce(pendente.promise);
  await press(LER);
  view.unmount();
  await settle(pendente, 'resolve', etapa === 'evento' ? data.event : { data: data.rows });
  expect(mathService.calculateDewPoint).not.toHaveBeenCalled();
});
