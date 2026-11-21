const assert = require('node:assert/strict');
const test = require('node:test');

const loadPairing = () => import('../src/domain/iot/dewPointPairing.js');
const loadFormulaVars = () => import('../src/domain/customFunctions/formulaVariables.js');

test('STALE_THRESHOLD_MS equals 15 minutes and isMeasurementStale evaluates boundaries', async () => {
  const { STALE_THRESHOLD_MS, isMeasurementStale } = await loadPairing();
  assert.equal(STALE_THRESHOLD_MS, 15 * 60 * 1000);

  const now = Date.parse('2026-11-21T12:00:00.000Z');
  assert.equal(isMeasurementStale('2026-11-21T11:50:00.000Z', now), false);
  assert.equal(isMeasurementStale('2026-11-21T11:45:00.000Z', now), false);
  assert.equal(isMeasurementStale('2026-11-21T11:44:59.000Z', now), true);
  assert.equal(isMeasurementStale('invalid-date', now), true);
});

test('validateDewPointInputs validates Magnus temperature [-45, 60] and humidity (0, 100]', async () => {
  const { validateDewPointInputs } = await loadPairing();

  assert.equal(validateDewPointInputs(24, 40).valid, true);
  assert.equal(validateDewPointInputs(-45, 100).valid, true);
  assert.equal(validateDewPointInputs(60, 0.1).valid, true);

  assert.equal(validateDewPointInputs(-45.1, 50).valid, false);
  assert.equal(validateDewPointInputs(60.1, 50).valid, false);
  assert.equal(validateDewPointInputs(24, 0).valid, false);
  assert.equal(validateDewPointInputs(24, -5).valid, false);
  assert.equal(validateDewPointInputs(24, 100.1).valid, false);
  assert.equal(validateDewPointInputs(null, 50).valid, false);
  assert.equal(validateDewPointInputs(24, '').valid, false);
});

test('pairDewPointFromEvent prefers DHT22 over BMP180 in the same device and event', async () => {
  const { pairDewPointFromEvent } = await loadPairing();
  const now = Date.parse('2026-11-21T12:05:00.000Z');
  const measurements = [
    {
      deviceId: 'dev-1',
      sensorId: 'bmp180-temperatura',
      sensorTipo: 'temperatura',
      valor: 26.2,
      unidade: 'C',
      timestamp: '2026-11-21T12:00:00.000Z',
      metadata: { eventId: 'evt-1', physicalSensorId: 'bmp180' },
    },
    {
      deviceId: 'dev-1',
      sensorId: 'dht22-temperatura',
      sensorTipo: 'temperatura',
      valor: 24.0,
      unidade: 'C',
      timestamp: '2026-11-21T12:00:00.000Z',
      metadata: { eventId: 'evt-1', physicalSensorId: 'dht22' },
    },
    {
      deviceId: 'dev-1',
      sensorId: 'dht22-umidade',
      sensorTipo: 'umidade',
      valor: 40.0,
      unidade: '%',
      timestamp: '2026-11-21T12:00:00.000Z',
      metadata: { eventId: 'evt-1', physicalSensorId: 'dht22' },
    },
  ];

  const paired = pairDewPointFromEvent(measurements, 'dev-1', { now });
  assert.equal(paired.valid, true);
  assert.equal(paired.complete, true);
  assert.equal(paired.temperatura, 24.0);
  assert.equal(paired.umidadeRelativa, 40.0);
  assert.equal(paired.preferredDht22, true);
  assert.equal(paired.temperatureSensor.sensorId, 'dht22-temperatura');
  assert.equal(paired.humiditySensor.sensorId, 'dht22-umidade');
  assert.equal(paired.stale, false);
});

test('pairDewPointFromEvent never mixes devices or distinct eventIds and blocks incomplete readings', async () => {
  const { pairDewPointFromEvent } = await loadPairing();
  const now = Date.parse('2026-11-21T12:30:00.000Z');

  // Different devices must not pair
  const crossDevice = pairDewPointFromEvent(
    [
      {
        deviceId: 'dev-1',
        sensorId: 'dht22-temperatura',
        sensorTipo: 'temperatura',
        valor: 24,
        unidade: 'C',
        timestamp: '2026-11-21T12:25:00.000Z',
        metadata: { eventId: 'evt-1' },
      },
      {
        deviceId: 'dev-2',
        sensorId: 'dht22-umidade',
        sensorTipo: 'umidade',
        valor: 40,
        unidade: '%',
        timestamp: '2026-11-21T12:25:00.000Z',
        metadata: { eventId: 'evt-1' },
      },
    ],
    'dev-1',
    { now },
  );
  assert.equal(crossDevice.valid, false);
  assert.equal(crossDevice.complete, false);
  assert.equal(crossDevice.reason, 'INCOMPLETE_EVENT');

  // Distinct eventIds must not mix
  const mixedEvents = pairDewPointFromEvent(
    [
      {
        deviceId: 'dev-1',
        sensorId: 'dht22-temperatura',
        sensorTipo: 'temperatura',
        valor: 24,
        unidade: 'C',
        timestamp: '2026-11-21T12:25:00.000Z',
        metadata: { eventId: 'evt-1' },
      },
      {
        deviceId: 'dev-1',
        sensorId: 'dht22-umidade',
        sensorTipo: 'umidade',
        valor: 40,
        unidade: '%',
        timestamp: '2026-11-21T12:26:00.000Z',
        metadata: { eventId: 'evt-2' },
      },
    ],
    'dev-1',
    { now },
  );
  assert.equal(mixedEvents.valid, false);
  assert.equal(mixedEvents.reason, 'MIXED_EVENTS');

  // Out-of-domain reading is blocked
  const outOfDomain = pairDewPointFromEvent(
    [
      {
        deviceId: 'dev-1',
        sensorId: 'dht22-temperatura',
        sensorTipo: 'temperatura',
        valor: 75,
        unidade: 'C',
        timestamp: '2026-11-21T12:25:00.000Z',
        metadata: { eventId: 'evt-3' },
      },
      {
        deviceId: 'dev-1',
        sensorId: 'dht22-umidade',
        sensorTipo: 'umidade',
        valor: 0,
        unidade: '%',
        timestamp: '2026-11-21T12:25:00.000Z',
        metadata: { eventId: 'evt-3' },
      },
    ],
    'dev-1',
    { now },
  );
  assert.equal(outOfDomain.valid, false);
  assert.equal(outOfDomain.reason, 'OUT_OF_DOMAIN');
});

test('groupMeasurementsByEvent groups strictly by deviceId + eventId and flags stale readings (> 15 min)', async () => {
  const { groupMeasurementsByEvent } = await loadPairing();
  const now = Date.parse('2026-11-21T13:00:00.000Z');
  const measurements = [
    {
      deviceId: 'dev-1',
      sensorId: 'dht22-temperatura',
      sensorTipo: 'temperatura',
      valor: 22,
      unidade: 'C',
      timestamp: '2026-11-21T12:30:00.000Z',
      metadata: { eventId: 'evt-old' },
    },
    {
      deviceId: 'dev-1',
      sensorId: 'dht22-umidade',
      sensorTipo: 'umidade',
      valor: 60,
      unidade: '%',
      timestamp: '2026-11-21T12:30:00.000Z',
      metadata: { eventId: 'evt-old' },
    },
    {
      deviceId: 'dev-1',
      sensorId: 'dht22-temperatura',
      sensorTipo: 'temperatura',
      valor: 25,
      unidade: 'C',
      timestamp: '2026-11-21T12:55:00.000Z',
      metadata: { eventId: 'evt-new' },
    },
    {
      deviceId: 'dev-2',
      sensorId: 'dht22-umidade',
      sensorTipo: 'umidade',
      valor: 50,
      unidade: '%',
      timestamp: '2026-11-21T12:55:00.000Z',
      metadata: { eventId: 'evt-new' },
    },
    {
      deviceId: 'dev-1',
      sensorId: 'dht22-umidade',
      sensorTipo: 'umidade',
      valor: 55,
      unidade: '%',
      timestamp: '2026-11-21T12:55:00.000Z',
    },
  ];

  const groups = groupMeasurementsByEvent(measurements, 'dev-1', { now });
  assert.equal(groups.length, 2);
  assert.equal(groups[0].eventId, 'evt-new');
  assert.equal(groups[0].pairing.valid, false);
  assert.equal(groups[0].pairing.reason, 'INCOMPLETE_EVENT');

  assert.equal(groups[1].eventId, 'evt-old');
  assert.equal(groups[1].pairing.valid, true);
  assert.equal(groups[1].pairing.stale, true);
  assert.match(groups[1].pairing.staleWarning, /15 minutos/);
});

test('extractFormulaVariables detects declared variables ignoring built-in functions and constants', async () => {
  const { extractFormulaVariables } = await loadFormulaVars();
  assert.deepEqual(
    extractFormulaVariables('sqrt(a^2 + b^2) + 2 * pi * r + exp(t) - e'),
    ['a', 'b', 'r', 't'],
  );
  assert.deepEqual(extractFormulaVariables('2 * pi * 5'), []);
});
