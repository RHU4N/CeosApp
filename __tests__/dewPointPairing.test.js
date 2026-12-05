// Pareamento temperatura/umidade do app: validação, evento, dispositivo, sensores e agrupamento.
import {
  isMeasurementStale, validateDewPointInputs, pairDewPointFromEvent, groupMeasurementsByEvent,
  STALE_THRESHOLD_MS, MAGNUS_MIN_TEMP_C, MAGNUS_MAX_TEMP_C,
} from '../src/domain/iot/dewPointPairing';

const now = Date.parse('2026-01-01T12:00:00Z');
const iso = (offsetMs = 0) => new Date(now - offsetMs).toISOString();
const temp = (extra = {}) => ({ deviceId: 'd1', sensorId: 't1', sensorTipo: 'temperatura', unidade: 'C', valor: 25, timestamp: iso(), metadata: { eventId: 'e1' }, ...extra });
const hum = (extra = {}) => ({ deviceId: 'd1', sensorId: 'h1', sensorTipo: 'umidade', unidade: '%', valor: 60, timestamp: iso(), metadata: { eventId: 'e1' }, ...extra });

test('constantes e frescor da medição', () => {
  expect(STALE_THRESHOLD_MS).toBe(900000);
  expect([MAGNUS_MIN_TEMP_C, MAGNUS_MAX_TEMP_C]).toEqual([-45, 60]);
  expect(isMeasurementStale('x', now)).toBe(true);
  expect(isMeasurementStale(now, 'agora inválido')).toBe(false);
  expect(isMeasurementStale(iso(), iso(1000))).toBe(false);
  expect(isMeasurementStale(now - 1000)).toBe(true);
  expect(isMeasurementStale(now, now + 10, 5)).toBe(true);
});

test('validação das entradas (posicional e objeto)', () => {
  expect(validateDewPointInputs(25, 60)).toMatchObject({ valid: true, error: '' });
  expect(validateDewPointInputs({ temperatura: ' 20 ', umidadeRelativa: '50' })).toMatchObject({ valid: true, temperatura: 20 });
  expect(validateDewPointInputs(null, null).errors).toHaveLength(2);
  expect(validateDewPointInputs(Infinity, 'x').errors).toHaveLength(2);
  expect(validateDewPointInputs('', ' ').errors).toHaveLength(2);
  expect(validateDewPointInputs('abc', 50).valid).toBe(false);
  expect(validateDewPointInputs(-50, 50).error).toMatch('entre');
  expect(validateDewPointInputs(70, 50).error).toMatch('entre');
  expect(validateDewPointInputs(20, 0).error).toMatch('maior que 0%');
  expect(validateDewPointInputs(20, 101).error).toMatch('maior que 0%');
});

describe('pairDewPointFromEvent', () => {
  test('sem medições, sem lista e dispositivo sem medições', () => {
    expect(pairDewPointFromEvent().reason).toBe('EMPTY_EVENT');
    expect(pairDewPointFromEvent('x', 'd1', { eventId: 'e1' })).toMatchObject({ reason: 'EMPTY_EVENT', deviceId: 'd1', eventId: 'e1' });
    expect(pairDewPointFromEvent([temp()], 'outro')).toMatchObject({ reason: 'DEVICE_MISMATCH', deviceId: 'outro' });
    expect(pairDewPointFromEvent([temp()], 'outro', { eventId: 'e1' }).eventId).toBe('e1');
    expect(pairDewPointFromEvent([null], undefined).reason).toBe('DEVICE_MISMATCH');
  });

  test('dispositivos e eventos misturados ou sem eventId', () => {
    expect(pairDewPointFromEvent([temp(), hum({ deviceId: 'd2' })], '').reason).toBe('MIXED_DEVICES');
    expect(pairDewPointFromEvent([temp(), hum({ deviceId: 'd2' })], null, { eventId: 'e1' }).eventId).toBe('e1');
    expect(pairDewPointFromEvent([temp({ metadata: {} }), hum({ metadata: { eventId: ' ' } })], 'd1')).toMatchObject({ reason: 'MISSING_EVENT_ID' });
    expect(pairDewPointFromEvent([temp()], 'd1', { eventId: 'outro' }).reason).toBe('MISSING_EVENT_ID');
    expect(pairDewPointFromEvent([temp(), hum({ metadata: { eventId: 'e2' } })], 'd1').reason).toBe('MIXED_EVENTS');
    expect(pairDewPointFromEvent([temp({ sensorId: undefined }), hum()], '', { now })).toMatchObject({ valid: true, deviceId: 'd1' });
    expect(pairDewPointFromEvent([temp({ deviceId: undefined })], '').deviceId).toBeNull();
  });

  test('leitura incompleta (falta temperatura, umidade ou ambas)', () => {
    expect(pairDewPointFromEvent([hum()], 'd1').error).toMatch('temperatura');
    expect(pairDewPointFromEvent([temp()], 'd1').error).toMatch('umidade');
    const neither = pairDewPointFromEvent([temp({ sensorTipo: 'pressao' })], 'd1', { now });
    expect(neither.error).toMatch('faltam');
    expect(neither.timestamp).toBe(iso());
    expect(pairDewPointFromEvent([temp({ unidade: 'F' }), hum({ unidade: 'g' }), { deviceId: 'd1', metadata: { eventId: 'e1' } }], 'd1').reason).toBe('INCOMPLETE_EVENT');
    expect(pairDewPointFromEvent([temp({ sensorId: 'dht22-t' })], 'd1').preferredDht22).toBe(false);
    expect(pairDewPointFromEvent([temp({ sensorId: 'dht22-t', valor: 99 }), hum()], 'd1').preferredDht22).toBe(false);
  });

  test('fora do domínio e leitura válida com DHT22, origem e requestId', () => {
    expect(pairDewPointFromEvent([temp({ valor: 80 }), hum()], 'd1', { now }).reason).toBe('OUT_OF_DOMAIN');
    const ok = pairDewPointFromEvent([
      temp({ sensorId: 'dht22-t', unidade: '°C', metadata: { eventId: 'e1', physicalSensorId: 'DHT22', origin: 'READ_ONCE', requestId: 'r1' } }),
      temp({ sensorId: 'bmp-t', valor: 24, unidade: undefined }),
      hum({ sensorId: 'dht22-h', valor: '61', unidade: undefined }),
    ], ' d1 ', { now, staleThresholdMs: 1000 });
    expect(ok).toMatchObject({ valid: true, preferredDht22: true, origin: 'READ_ONCE', requestId: 'r1', stale: false, temperatura: 25, umidadeRelativa: 61 });
    const stale = pairDewPointFromEvent([temp({ timestamp: iso(STALE_THRESHOLD_MS + 1000) }), hum({ timestamp: undefined, metadata: { eventId: 'e1', receivedAt: iso(STALE_THRESHOLD_MS + 2000), origin: 'PUSH' } })], 'd1', { now });
    expect(stale).toMatchObject({ stale: true, origin: 'PUSH' });
    expect(stale.staleWarning).toMatch('15 minutos');
    const humOrigin = pairDewPointFromEvent([temp({ timestamp: undefined, criadoEm: now - 1000 }), hum({ metadata: { eventId: 'e1', origin: 'LEGACY', requestId: 'r2' } })], 'd1', { now });
    expect(humOrigin).toMatchObject({ origin: 'LEGACY', requestId: 'r2' });
    const scopedOrigin = pairDewPointFromEvent([temp({ metadata: { eventId: 'e1' } }), hum(), { deviceId: 'd1', sensorTipo: 'pressao', metadata: { eventId: 'e1', origin: 'X', requestId: 'r3' } }], 'd1', { now });
    expect(scopedOrigin).toMatchObject({ origin: 'PUSH' });
    const fromScoped = pairDewPointFromEvent([{ deviceId: 'd1', sensorTipo: 'pressao', metadata: { eventId: 'e1', origin: 'X', requestId: 'r3' } }, temp({ metadata: { eventId: 'e1' } })], 'd1', { now });
    expect(fromScoped).toMatchObject({ origin: 'X', requestId: 'r3' });
    expect(pairDewPointFromEvent([temp({ timestamp: 'inválido' }), hum({ timestamp: 'inválido' })], 'd1', { now }).timestamp).toBeNull();
  });
});

test('agrupamento por evento: filtros, ordenação e timestamp de reserva', () => {
  expect(groupMeasurementsByEvent()).toEqual([]);
  expect(groupMeasurementsByEvent('x')).toEqual([]);
  const groups = groupMeasurementsByEvent([
    null, 'texto',
    temp({ deviceId: 'd2' }),
    { sensorId: 'sem-dispositivo', metadata: { eventId: 'e9' } },
    temp({ metadata: {} }),
    temp(), hum(),
    temp({ metadata: { eventId: 'e0' }, timestamp: iso(60000) }),
    { deviceId: 'd1', sensorTipo: 'pressao', timestamp: 'x', metadata: { eventId: 'e5' } },
  ], 'd1', { now });
  expect(groups.map((g) => g.eventId)).toEqual(['e1', 'e0', 'e5']);
  expect(groups[0].pairing.valid).toBe(true);
  expect(groupMeasurementsByEvent([temp(), temp({ deviceId: 'd2' }), { sensorId: 'x', metadata: { eventId: 'e3' } }], ' ', { now })).toHaveLength(2);
  const invalid = groupMeasurementsByEvent([
    { deviceId: 'd1', timestamp: 'x', metadata: { eventId: 'a' } },
    temp({ metadata: { eventId: 'b' } }),
    { deviceId: 'd1', timestamp: 'y', metadata: { eventId: 'c' } },
  ], 'd1', { now });
  expect(invalid[0].eventId).toBe('b');
});
