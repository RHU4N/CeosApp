export const STALE_THRESHOLD_MS = 15 * 60 * 1000;
export const MAGNUS_MIN_TEMP_C = -45;
export const MAGNUS_MAX_TEMP_C = 60;

function toFiniteNumber(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value.trim());
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function getMeasurementEventId(measurement) {
  const eventId = measurement?.metadata?.eventId;
  return typeof eventId === 'string' && eventId.trim() ? eventId.trim() : null;
}

function isDht22Measurement(measurement) {
  const physical = String(measurement?.metadata?.physicalSensorId || '').toLowerCase();
  const sensorId = String(measurement?.sensorId || '').toLowerCase();
  return physical.includes('dht22') || sensorId.includes('dht22');
}

function isTemperatureMeasurement(measurement) {
  const tipo = String(measurement?.sensorTipo || '').toLowerCase();
  const unit = String(measurement?.unidade || '').trim().toLowerCase();
  return tipo === 'temperatura' && (!unit || unit === 'c' || unit === '°c');
}

function isHumidityMeasurement(measurement) {
  const tipo = String(measurement?.sensorTipo || '').toLowerCase();
  const unit = String(measurement?.unidade || '').trim();
  return tipo === 'umidade' && (!unit || unit === '%');
}

function pickPreferredSensor(candidates) {
  if (!candidates.length) return null;
  return candidates.find(isDht22Measurement) || candidates[0];
}

function resolveLatestTimestamp(measurements) {
  let latestMs = -Infinity;
  let latestIso = null;

  for (const item of measurements) {
    const raw = item?.timestamp || item?.metadata?.receivedAt || item?.criadoEm;
    const ms = typeof raw === 'number' ? raw : Date.parse(raw);
    if (Number.isFinite(ms) && ms > latestMs) {
      latestMs = ms;
      latestIso = typeof raw === 'string' ? raw : new Date(ms).toISOString();
    }
  }

  return latestIso;
}

function summarizeSensor(measurement) {
  if (!measurement) return null;
  return {
    sensorId: measurement.sensorId,
    physicalSensorId: measurement.metadata?.physicalSensorId || null,
    unidade: measurement.unidade || null,
    valor: toFiniteNumber(measurement.valor),
    isDht22: isDht22Measurement(measurement),
  };
}

export function isMeasurementStale(
  timestamp,
  now = Date.now(),
  thresholdMs = STALE_THRESHOLD_MS,
) {
  const timeMs = typeof timestamp === 'number' ? timestamp : Date.parse(timestamp);
  if (!Number.isFinite(timeMs)) return true;

  const nowMs = typeof now === 'number' ? now : Date.parse(now);
  if (!Number.isFinite(nowMs)) return false;

  return nowMs - timeMs > thresholdMs;
}

export function validateDewPointInputs(temperatura, umidadeRelativa) {
  const rawTemp =
    typeof temperatura === 'object' && temperatura !== null
      ? temperatura.temperatura
      : temperatura;
  const rawHumidity =
    typeof temperatura === 'object' && temperatura !== null
      ? temperatura.umidadeRelativa
      : umidadeRelativa;

  const t = toFiniteNumber(rawTemp);
  const ur = toFiniteNumber(rawHumidity);
  const errors = [];

  if (t === null) {
    errors.push('Informe uma temperatura numérica válida em °C.');
  } else if (t < MAGNUS_MIN_TEMP_C || t > MAGNUS_MAX_TEMP_C) {
    errors.push(
      `A temperatura (${t} °C) deve estar entre ${MAGNUS_MIN_TEMP_C} °C e ${MAGNUS_MAX_TEMP_C} °C para a equação de Magnus.`,
    );
  }

  if (ur === null) {
    errors.push('Informe uma umidade relativa numérica válida em %.');
  } else if (ur <= 0 || ur > 100) {
    errors.push('A umidade relativa deve ser maior que 0% e menor ou igual a 100%.');
  }

  return {
    valid: errors.length === 0,
    errors,
    error: errors[0] || '',
    temperatura: t,
    umidadeRelativa: ur,
  };
}

export function pairDewPointFromEvent(measurements = [], deviceId, options = {}) {
  if (!Array.isArray(measurements) || measurements.length === 0) {
    return {
      valid: false,
      complete: false,
      reason: 'EMPTY_EVENT',
      error: 'Nenhuma medição encontrada para este evento.',
      errors: ['Nenhuma medição encontrada para este evento.'],
      deviceId: deviceId || null,
      eventId: options.eventId || null,
      temperatura: null,
      umidadeRelativa: null,
      timestamp: null,
      stale: true,
      staleWarning: '',
      sensors: [],
      temperatureSensor: null,
      humiditySensor: null,
      preferredDht22: false,
    };
  }

  const normalizedDeviceId = typeof deviceId === 'string' && deviceId.trim() ? deviceId.trim() : null;
  const byDevice = normalizedDeviceId
    ? measurements.filter((m) => m && m.deviceId === normalizedDeviceId)
    : measurements.filter(Boolean);

  if (byDevice.length === 0) {
    const error = 'Nenhuma medição pertence ao dispositivo selecionado.';
    return {
      valid: false,
      complete: false,
      reason: 'DEVICE_MISMATCH',
      error,
      errors: [error],
      deviceId: normalizedDeviceId,
      eventId: options.eventId || null,
      temperatura: null,
      umidadeRelativa: null,
      timestamp: null,
      stale: true,
      staleWarning: '',
      sensors: [],
      temperatureSensor: null,
      humiditySensor: null,
      preferredDht22: false,
    };
  }

  const distinctDevices = new Set(byDevice.map((m) => m.deviceId).filter(Boolean));
  if (distinctDevices.size > 1) {
    const error = 'Medições de dispositivos diferentes não podem ser combinadas.';
    return {
      valid: false,
      complete: false,
      reason: 'MIXED_DEVICES',
      error,
      errors: [error],
      deviceId: normalizedDeviceId,
      eventId: options.eventId || null,
      temperatura: null,
      umidadeRelativa: null,
      timestamp: null,
      stale: true,
      staleWarning: '',
      sensors: [],
      temperatureSensor: null,
      humiditySensor: null,
      preferredDht22: false,
    };
  }

  const resolvedDeviceId = normalizedDeviceId || Array.from(distinctDevices)[0] || null;
  const requestedEventId =
    typeof options.eventId === 'string' && options.eventId.trim() ? options.eventId.trim() : null;

  const withEventId = byDevice.filter((m) => getMeasurementEventId(m) !== null);
  const scoped = requestedEventId
    ? withEventId.filter((m) => getMeasurementEventId(m) === requestedEventId)
    : withEventId;

  if (scoped.length === 0) {
    const error = 'Leitura sem identificador de evento (eventId) não pode ser pareada com segurança.';
    return {
      valid: false,
      complete: false,
      reason: 'MISSING_EVENT_ID',
      error,
      errors: [error],
      deviceId: resolvedDeviceId,
      eventId: requestedEventId,
      temperatura: null,
      umidadeRelativa: null,
      timestamp: resolveLatestTimestamp(byDevice),
      stale: true,
      staleWarning: '',
      sensors: [],
      temperatureSensor: null,
      humiditySensor: null,
      preferredDht22: false,
    };
  }

  const distinctEvents = new Set(scoped.map(getMeasurementEventId));
  if (distinctEvents.size > 1) {
    const error = 'Medições de eventos diferentes (metadata.eventId distintos) não podem ser combinadas.';
    return {
      valid: false,
      complete: false,
      reason: 'MIXED_EVENTS',
      error,
      errors: [error],
      deviceId: resolvedDeviceId,
      eventId: null,
      temperatura: null,
      umidadeRelativa: null,
      timestamp: null,
      stale: true,
      staleWarning: '',
      sensors: [],
      temperatureSensor: null,
      humiditySensor: null,
      preferredDht22: false,
    };
  }

  const resolvedEventId = requestedEventId || Array.from(distinctEvents)[0];
  const tempCandidates = scoped.filter(
    (m) => isTemperatureMeasurement(m) && toFiniteNumber(m.valor) !== null,
  );
  const humCandidates = scoped.filter(
    (m) => isHumidityMeasurement(m) && toFiniteNumber(m.valor) !== null,
  );

  const tempMeasurement = pickPreferredSensor(tempCandidates);
  const humMeasurement = pickPreferredSensor(humCandidates);

  const relevantMeasurements = [tempMeasurement, humMeasurement].filter(Boolean);
  const timestamp = resolveLatestTimestamp(
    relevantMeasurements.length ? relevantMeasurements : scoped,
  );
  const stale = isMeasurementStale(timestamp, options.now, options.staleThresholdMs);
  const staleWarning = stale
    ? 'Atenção: esta leitura tem mais de 15 minutos.'
    : '';
  const origin =
    tempMeasurement?.metadata?.origin ||
    humMeasurement?.metadata?.origin ||
    scoped[0]?.metadata?.origin ||
    'PUSH';
  const requestId =
    tempMeasurement?.metadata?.requestId ||
    humMeasurement?.metadata?.requestId ||
    scoped[0]?.metadata?.requestId ||
    null;

  const temperatureSensor = summarizeSensor(tempMeasurement);
  const humiditySensor = summarizeSensor(humMeasurement);
  const sensors = [temperatureSensor?.sensorId, humiditySensor?.sensorId].filter(Boolean);

  if (!tempMeasurement || !humMeasurement) {
    let error = 'Leitura incompleta: faltam temperatura e umidade relativa neste evento.';
    if (!tempMeasurement && humMeasurement) {
      error = 'Leitura incompleta: falta medição válida de temperatura (°C) neste evento.';
    } else if (tempMeasurement && !humMeasurement) {
      error = 'Leitura incompleta: falta medição válida de umidade relativa (%) neste evento.';
    }

    return {
      valid: false,
      complete: false,
      reason: 'INCOMPLETE_EVENT',
      error,
      errors: [error],
      deviceId: resolvedDeviceId,
      eventId: resolvedEventId,
      temperatura: temperatureSensor?.valor ?? null,
      umidadeRelativa: humiditySensor?.valor ?? null,
      timestamp,
      stale,
      staleWarning,
      origin,
      requestId,
      sensors,
      temperatureSensor,
      humiditySensor,
      preferredDht22: Boolean(temperatureSensor?.isDht22 && humiditySensor?.isDht22),
    };
  }

  const temperatura = toFiniteNumber(tempMeasurement.valor);
  const umidadeRelativa = toFiniteNumber(humMeasurement.valor);
  const validation = validateDewPointInputs(temperatura, umidadeRelativa);

  if (!validation.valid) {
    return {
      valid: false,
      complete: true,
      reason: 'OUT_OF_DOMAIN',
      error: validation.error,
      errors: validation.errors,
      deviceId: resolvedDeviceId,
      eventId: resolvedEventId,
      temperatura,
      umidadeRelativa,
      timestamp,
      stale,
      staleWarning,
      origin,
      requestId,
      sensors,
      temperatureSensor,
      humiditySensor,
      preferredDht22: Boolean(temperatureSensor?.isDht22 && humiditySensor?.isDht22),
    };
  }

  return {
    valid: true,
    complete: true,
    reason: null,
    error: '',
    errors: [],
    deviceId: resolvedDeviceId,
    eventId: resolvedEventId,
    temperatura,
    umidadeRelativa,
    timestamp,
    stale,
    staleWarning,
    origin,
    requestId,
    sensors,
    temperatureSensor,
    humiditySensor,
    preferredDht22: Boolean(temperatureSensor?.isDht22 && humiditySensor?.isDht22),
  };
}

export function groupMeasurementsByEvent(measurements = [], deviceId, options = {}) {
  if (!Array.isArray(measurements) || measurements.length === 0) return [];

  const targetDeviceId = typeof deviceId === 'string' && deviceId.trim() ? deviceId.trim() : null;
  const groups = new Map();

  for (const item of measurements) {
    if (!item || typeof item !== 'object') continue;
    if (targetDeviceId && item.deviceId !== targetDeviceId) continue;
    if (!item.deviceId) continue;

    const eventId = getMeasurementEventId(item);
    if (!eventId) continue;

    const key = `${item.deviceId}::${eventId}`;
    if (!groups.has(key)) {
      groups.set(key, {
        eventId,
        deviceId: item.deviceId,
        measurements: [],
      });
    }
    groups.get(key).measurements.push(item);
  }

  return Array.from(groups.values())
    .map((group) => {
      const pairing = pairDewPointFromEvent(group.measurements, group.deviceId, {
        ...options,
        eventId: group.eventId,
      });
      const timestamp = pairing.timestamp || resolveLatestTimestamp(group.measurements);
      return {
        eventId: group.eventId,
        deviceId: group.deviceId,
        timestamp,
        origin: pairing.origin,
        requestId: pairing.requestId,
        measurements: group.measurements,
        pairing,
      };
    })
    .sort((a, b) => {
      const timeA = Date.parse(a.timestamp) || 0;
      const timeB = Date.parse(b.timestamp) || 0;
      return timeB - timeA;
    });
}
