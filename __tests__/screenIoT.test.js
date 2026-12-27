// Meu IoT: abas, dispositivos, leitura sob demanda, histórico, solicitações e notificações.
import { mockState, resetMockState, pressStyles } from './helpers/screenMocks';
import React from 'react';
import { Alert, AppState, RefreshControl } from 'react-native';
import { render, screen, fireEvent, act } from '@testing-library/react-native';
import { iotService } from '../src/services/iotService';

jest.mock('../src/components/iot/IoTPairDevice', () => {
  const { Text } = require('react-native');
  return { IoTPairDevice: ({ onPaired }) => <Text onPress={() => onPaired(require('./helpers/screenMocks').mockState.paired)}>parear</Text> };
});

const IoT = require('../src/app/(app)/iot').default;

const flush = () => act(async () => {});
const press = (text, index = -1) => act(async () => { fireEvent.press(screen.getAllByText(text).at(index)); });
const choose = (name) => act(async () => { fireEvent.press(screen.getByLabelText(name)); });
const shows = (text) => expect(screen.getAllByText(text, { exact: false }).length).toBeGreaterThan(0);

const sensor = { sensorId: 'temp', nome: 'Temperatura', tipo: 'temperatura', unidade: 'C' };
const base = { sensores: [sensor], capacidades: { supportsOnDemand: true }, ultimoContato: '2026-12-01T10:00:00Z' };
const ativo = { ...base, deviceId: 'd1', nome: 'Estação', descricao: 'Sala', status: 'ACTIVE', conexao: 'CONECTADO', modelo: 'ESP32', ultimaMedicao: '2026-12-01T10:00:00Z' };
const revogado = { ...base, deviceId: 'd2', nome: 'Antiga', status: 'REVOKED', conexao: 'REVOGADO', ultimaMedicao: null, capacidades: { supportsOnDemand: false } };
const legado = { ...base, deviceId: 'd3', nome: 'Legado', status: 'LEGACY', legacy: true, historyOnly: true, capacidades: {} };
const measurement = (extra = {}) => ({ id: 'm1', _id: 'm1', sensorId: 'temp', sensorTipo: 'temperatura', valor: 25, unidade: 'C', timestamp: '2026-12-01T10:00:00Z', ...extra });

let data;
function serve(overrides = {}) {
  data = {
    devices: [ativo, revogado, legado],
    notes: [],
    notePages: 1,
    requests: [],
    requestPages: 1,
    rows: [],
    pages: 1,
    ...overrides,
  };
  iotService.get.mockImplementation(async (url) => {
    if (url === '/iot/devices') return data.devices;
    if (url === '/notifications') return { items: data.notes, pagination: { totalPages: data.notePages } };
    if (url.endsWith('/dashboard')) return [measurement()];
    if (url === '/iot/requests') return { items: data.requests, pagination: { totalPages: data.requestPages } };
    if (url.startsWith('/iot/events/')) return [measurement(), measurement({ _id: undefined, id: 'm2' })];
    if (url.startsWith('/iot/requests/')) return data.linked;
    throw new Error(`inesperado ${url}`);
  });
  iotService.measurements.mockImplementation(async () => ({ data: data.rows, pagination: { page: 1, total: data.rows.length, totalPages: data.pages } }));
  iotService.post.mockResolvedValue({});
  iotService.patch.mockResolvedValue({});
}

async function open(overrides) {
  serve(overrides);
  const view = render(<IoT />);
  await flush();
  await flush();
  return view;
}

let alerta;
beforeEach(() => {
  resetMockState();
  mockState.auth.user = { id: 'u' };
  mockState.notifications.open = jest.fn();
  mockState.notifications.error = '';
  AppState.currentState = 'active';
  alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
const confirmar = () => act(async () => { await alerta.mock.calls.at(-1)[2][1].onPress(); });

test('sem sessão pede para entrar e não consulta a API', async () => {
  mockState.auth.user = null;
  render(<IoT />);
  await flush();
  shows('Entre na sua conta');
  expect(iotService.get).not.toHaveBeenCalled();
});

test('painel: lê sob demanda, reaproveita a chave após erro e edita o dispositivo', async () => {
  const view = await open();
  pressStyles(view.UNSAFE_root);
  shows('Sala');

  iotService.post.mockRejectedValueOnce(new Error('fila cheia'));
  await press('Solicitar leitura');
  shows('fila cheia');
  await press('Solicitar leitura');
  const chaves = iotService.post.mock.calls.map((c) => c[2]);
  expect(chaves[0]).toBe(chaves[1]);
  shows('Leitura solicitada');

  await press('Editar dispositivo');
  fireEvent.changeText(screen.getByLabelText('Nome'), 'Novo nome');
  fireEvent.changeText(screen.getByLabelText('Descrição'), 'Varanda');
  iotService.patch.mockRejectedValueOnce(new Error('não salvou'));
  await press('Salvar');
  shows('não salvou');
  await press('Salvar');
  expect(iotService.patch).toHaveBeenLastCalledWith('/iot/devices/d1', { nome: 'Novo nome', descricao: 'Varanda' });
  expect(screen.queryByText('Salvar')).toBeNull();
});

test('desconectar e remover pedem confirmação e informam o resultado ou o erro', async () => {
  await open();
  await press('Desconectar');
  await confirmar();
  expect(iotService.post).toHaveBeenCalledWith('/iot/devices/d1/revoke');
  shows('Dispositivo desconectado');
  await press('Remover');
  await confirmar();
  shows('Dispositivo removido');
  iotService.post.mockRejectedValueOnce(new Error('negado'));
  await press('Remover');
  await confirmar();
  shows('negado');
});

test('lista de dispositivos mostra estados, ações e abre o painel escolhido', async () => {
  const semConexao = { ...base, deviceId: 'd4', nome: 'Sem estado', status: 'PENDING', tipoDispositivo: '' };
  await open({ devices: [ativo, revogado, legado, semConexao] });
  await press('Dispositivos');
  shows('Meus dispositivos IoT');
  shows('Nenhuma ainda');
  await press('Desconectar', 0);
  await confirmar();
  expect(iotService.post).toHaveBeenCalledWith('/iot/devices/d1/revoke');
  await press('Remover', 0);
  await confirmar();
  expect(iotService.post).toHaveBeenCalledWith('/iot/devices/d1/unlink');
  await press('Abrir painel', 1);
  shows('Aceita apenas envio espontâneo');
  await press('Legado');
  shows('Somente histórico');
  await press('Sem estado');
  shows('Pendente');
});

test('sem dispositivo oferece adicionar e, após parear, informa e recarrega', async () => {
  await open({ devices: [] });
  shows('Nenhum dispositivo ainda');
  await press('Adicionar meu primeiro dispositivo');
  mockState.paired = { device: { deviceId: 'd1' }, reconnected: false };
  data.devices = [ativo];
  await press('parear');
  shows('Dispositivo associado');
  await press('Adicionar');
  mockState.paired = { device: { deviceId: 'd1' }, reconnected: true };
  iotService.get.mockRejectedValueOnce(new Error('lista caiu'));
  await press('parear');
  shows('Dispositivo reconectado');
});

test('histórico: filtros, ordem, paginação e leitura completa', async () => {
  const rows = [
    measurement({ metadata: { timestampOrigin: 'collectedAt', eventId: 'e1', origin: 'PUSH' } }),
    measurement({ id: 'm9' }),
  ];
  await open({ rows, pages: 2 });
  await press('Histórico');
  const ultima = () => iotService.measurements.mock.calls.at(-2)[0];
  await choose('Temperatura');
  expect(ultima().sensorId).toBe('temp');
  await choose('Todos');
  await choose('Últimas 24 h');
  expect(ultima().startDate).not.toBe('');
  await choose('Tudo');
  expect(ultima().startDate).toBe('');
  await press('Mais recentes primeiro');
  expect(ultima().order).toBe('asc');
  await press('Mais antigas primeiro');
  await press('Próxima');
  expect(ultima().page).toBe(2);
  await press('Anterior');
  expect(ultima().page).toBe(1);

  await press('Abrir leitura completa');
  shows('Resultado da leitura');
  await press('Fechar resultado');
  iotService.get.mockRejectedValueOnce(new Error('evento sumiu'));
  await press('Abrir leitura completa');
  shows('evento sumiu');
});

test('histórico vazio sem dispositivo selecionado', async () => {
  await open({ devices: [] });
  await press('Histórico');
  shows('Nenhum dispositivo ainda');
  shows('Página 1 de 1');
});

test('solicitações: estados, cancelamento, resultado e paginação', async () => {
  const req = (requestId, status, extra = {}) => ({ requestId, status, createdAt: '2026-12-01T10:00:00Z', expiresAt: '2026-12-01T10:05:00Z', ...extra });
  await open({ requests: [req('r1', 'QUEUED'), req('r2', 'COMPLETED', { resultEventId: 'e1' }), req('r3', 'FAILED', { errorCode: 'DEVICE_OFFLINE' })], requestPages: 2 });
  await press('Solicitações');
  shows('Dispositivo offline');
  await press('Cancelar');
  expect(iotService.post).toHaveBeenCalledWith('/iot/requests/r1/cancel');
  iotService.post.mockRejectedValueOnce(new Error('já concluída'));
  await press('Cancelar');
  shows('já concluída');
  await press('Ver resultado');
  shows('Resultado da leitura');
  await press('Próxima');
  await press('Anterior');
  expect(iotService.get).toHaveBeenCalledWith('/iot/requests', expect.objectContaining({ page: 2 }));
});

test('notificações: abre, marca como lida e pagina', async () => {
  mockState.notifications.error = 'sem avisos';
  mockState.notifications.count = 1;
  const nota = (notificationId, extra) => ({ notificationId, title: `Aviso ${notificationId}`, message: 'pronta', createdAt: '2026-12-01T10:00:00Z', ...extra });
  await open({ notes: [nota('n1'), nota('n2', { readAt: '2026-12-01T11:00:00Z' })], notePages: 2 });
  await press('Notificações (1)');
  shows('sem avisos');
  await press('Ver resultado / solicitação', 0);
  expect(mockState.notifications.open).toHaveBeenCalled();
  await press('Marcar como lida');
  expect(mockState.notifications.markRead).toHaveBeenCalled();
  mockState.notifications.markRead.mockRejectedValueOnce(new Error('não marcou'));
  await press('Marcar como lida');
  shows('não marcou');
  await press('Próxima');
  await press('Anterior');
  expect(iotService.get).toHaveBeenCalledWith('/notifications', { page: 2, limit: 25 });
});

test('parâmetros de navegação abrem a aba e a solicitação concluída ou pendente', async () => {
  mockState.params = { tab: 'notifications' };
  await open();
  shows('Nenhuma notificação');
  screen.unmount();

  mockState.params = { requestId: 'r1' };
  await open({ linked: { deviceId: 'd1', status: 'COMPLETED', resultEventId: 'e1' } });
  shows('Resultado da leitura');
  screen.unmount();

  await open({ linked: { deviceId: 'd1', status: 'QUEUED' } });
  shows('Na fila');
  screen.unmount();

  serve();
  iotService.get.mockImplementation(async (url) => {
    if (url === '/iot/requests/r1') throw new Error('solicitação não existe');
    if (url === '/notifications') return { items: [], pagination: { totalPages: 1 } };
    return [];
  });
  render(<IoT />);
  await flush();
  shows('solicitação não existe');
});

test('atualização manual, periódica e ao voltar ao app; pausa em segundo plano', async () => {
  jest.useFakeTimers();
  let onChange;
  const remove = jest.fn();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_e, cb) => { onChange = cb; return { remove }; });
  AppState.currentState = 'active';
  const view = await open();
  await press('Atualizar');
  iotService.get.mockRejectedValueOnce(new Error('atualização falhou'));
  await act(async () => { await view.UNSAFE_getByType(RefreshControl).props.onRefresh(); });
  shows('atualização falhou');

  const antes = iotService.get.mock.calls.length;
  await act(async () => { jest.advanceTimersByTime(15000); });
  expect(iotService.get.mock.calls.length).toBeGreaterThan(antes);
  await act(async () => { onChange('background'); onChange('active'); });
  iotService.get.mockRejectedValueOnce(new Error('consulta periódica falhou'));
  await act(async () => { jest.advanceTimersByTime(15000); });
  shows('consulta periódica falhou');

  AppState.currentState = 'background';
  const parado = iotService.get.mock.calls.length;
  await act(async () => { jest.advanceTimersByTime(15000); });
  expect(iotService.get.mock.calls.length).toBe(parado);
  view.unmount();
  expect(remove).toHaveBeenCalled();
  jest.useRealTimers();
});

test('erro ao carregar os dispositivos e chave gerada sem crypto.randomUUID', async () => {
  serve();
  iotService.get.mockImplementation(async (url) => {
    if (url === '/iot/devices') throw new Error('sem dispositivos agora');
    return { items: [], pagination: { totalPages: 1 } };
  });
  render(<IoT />);
  await flush();
  shows('sem dispositivos agora');
  screen.unmount();

  const original = globalThis.crypto;
  Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true });
  await open();
  await press('Solicitar leitura');
  expect(iotService.post.mock.calls.at(-1)[2]).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  Object.defineProperty(globalThis, 'crypto', { value: original, configurable: true });
});

test('toque duplo pede uma leitura só; edição sem descrição; falha depois de sair da tela', async () => {
  const view = await open({ devices: [{ ...ativo, descricao: undefined }] });
  await press('Editar dispositivo');
  expect(screen.getByLabelText('Descrição').props.value).toBe('');

  const botao = view.UNSAFE_root.findAll((n) => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function'
    && n.findAll((c) => c.props.children === 'Solicitar leitura').length > 0)[0];
  await act(async () => { botao.props.onPress(); botao.props.onPress(); });
  expect(iotService.post.mock.calls.filter((c) => c[0].endsWith('/requests'))).toHaveLength(1);
  view.unmount();

  let falhar;
  iotService.get.mockImplementation((url) => (url === '/notifications'
    ? new Promise((_resolve, reject) => { falhar = reject; })
    : Promise.resolve([])));
  const outra = render(<IoT />);
  await flush();
  outra.unmount();
  await act(async () => { falhar(new Error('tarde demais')); });
});
