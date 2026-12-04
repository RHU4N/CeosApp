/* global __dirname */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const babel = require("@babel/core");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
function load(relative, dependencies = {}) {
  const filename = path.join(__dirname, "..", relative);
  const { code } = babel.transformSync(fs.readFileSync(filename, "utf8"), {
    filename,
    configFile: false,
    babelrc: false,
    plugins: [
      ["@babel/plugin-transform-react-jsx", { runtime: "automatic" }],
      "@babel/plugin-transform-modules-commonjs",
    ],
  });
  const module = { exports: {} };
  new Function("require", "module", "exports", code)(
    (name) => dependencies[name] || (name.startsWith('.') ? load(path.relative(path.join(__dirname, '..'), path.resolve(path.dirname(filename), name.endsWith('.js') ? name : name + '.js'))) : require(name)),
    module,
    module.exports,
  );
  return module.exports;
}
test("native measurement cards and indicators retain real units, sensor identity and empty state", () => {
  const native = { StyleSheet: { create: (s) => s } };
  for (const name of ["View", "Text", "TextInput", "Pressable"])
    native[name] = ({ children }) => React.createElement("div", null, children);
  const ui = load("src/components/iot/IoTComponents.js", {
    "react-native": native,
    "../../constants/theme": { colors: {}, radii: {}, spacing: {} },
  });
  const sensor = {
    nome: "Sensor real",
    sensorId: "temp",
    tipo: "temperatura",
    unidade: "C",
  };
  assert.match(
    renderToStaticMarkup(React.createElement(ui.MeasurementCard, { sensor })),
    /Sem medição/,
  );
  const row = {
    id: "1",
    sensorId: "temp",
    valor: 25.6,
    unidade: "C",
    timestamp: "2026-11-14T10:00:00Z",
  };
  const html = renderToStaticMarkup(
    React.createElement(ui.MeasurementCard, { sensor, measurement: row }),
  );
  assert.match(html, /25,6 °C/);
  assert.match(html, /Sensor real/);
  assert.match(html, /Temperatura/);
  assert.doesNotMatch(html, /temp/, "o identificador técnico do sensor não é exibido");
  assert.match(html, /Recebido no servidor/);
  const indicators = renderToStaticMarkup(
    React.createElement(ui.IoTIndicators, {
      sensor,
      measurements: [
        row,
        { ...row, id: "2", sensorId: "humid", valor: 99, unidade: "%" },
      ],
    }),
  );
  assert.doesNotMatch(indicators, /99/);
});

test('IoT apresenta pt-BR sem traduzir enums nem alterar números do transporte', () => {
  const ui = load('src/components/iot/presentation.js');
  const row = Object.freeze({ status: 'QUEUED', valor: 1013.16, unidade: 'hPa' });
  assert.equal(ui.statuses[row.status], 'Na fila');
  assert.equal(ui.number(row.valor), '1.013,16');
  assert.equal(ui.unit(row.unidade), 'hPa');
  assert.equal(ui.deviceStatus('PROVISIONING'), 'Aguardando pareamento');
  assert.equal(ui.measurementOrigin('READ_ONCE'), 'Medição solicitada');
  assert.equal(ui.requestError('SENSOR_FAILURE'), 'Não foi possível ler os sensores.');
  assert.deepEqual(row, { status: 'QUEUED', valor: 1013.16, unidade: 'hPa' });
});
test("mobile uses existing bearer session, preserves pagination and sends an idempotency key over real HTTP", async () => {
  const seen = [];
  const server = http.createServer((req, res) => {
    seen.push({
      url: req.url,
      authorization: req.headers.authorization,
      idempotencyKey: req.headers["idempotency-key"],
    });
    res.setHeader("content-type", "application/json");
    res.end(
      JSON.stringify(
        req.url.startsWith("/iot/measurements")
          ? {
              success: true,
              data: [{ valor: 1 }],
              pagination: { total: 1, page: 1 },
            }
          : { success: true, data: { requestId: "request", status: "QUEUED" } },
      ),
    );
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const client = load("src/services/apiClient.js");
    client.setAccessToken("local-test-session");
    const service = load("src/services/iotService.js", {
      "../config/env": {
        loginApiUrl: `http://127.0.0.1:${server.address().port}`,
      },
      "./apiClient": client,
    }).iotService;
    const result = await service.measurements({ sensorId: "temp", page: 1 });
    assert.equal(result.pagination.total, 1);
    assert.equal(result.data[0].valor, 1);
    await service.post("/iot/devices/device/requests", {}, "test-key");
    assert.equal(seen[0].authorization, "Bearer local-test-session");
    assert.equal(seen[1].idempotencyKey, "test-key");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("concurrent expired sessions share a refresh and retry without logging the user out", async () => {
  let refreshes = 0,
    resets = 0;
  const server = http.createServer((req, res) => {
    const valid = req.headers.authorization === "Bearer renewed";
    res.statusCode = valid ? 200 : 401;
    res.setHeader("content-type", "application/json");
    res.end(
      JSON.stringify(
        valid ? { data: { ok: true } } : { error: { message: "expired" } },
      ),
    );
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const client = load("src/services/apiClient.js");
    client.setAccessToken("expired");
    client.setUnauthorizedHandler(() => {
      resets++;
    });
    client.setRefreshHandler(async ({ sessionVersion }) => {
      refreshes++;
      await new Promise((resolve) => setTimeout(resolve, 25));
      client.setAccessToken("renewed", sessionVersion);
    });
    const url = "http://127.0.0.1:" + server.address().port;
    const results = await Promise.all([
      client.request(url, { auth: true }),
      client.request(url, { auth: true }),
    ]);
    assert.ok(results.every((r) => r.ok));
    assert.equal(refreshes, 1);
    assert.equal(resets, 0);
    client.setAccessToken("expired");
    client.setRefreshHandler(async () => {
      throw new client.ApiError("temporary", 503);
    });
    await assert.rejects(client.request(url, { auth: true }), { status: 503 });
    assert.equal(resets, 0);
    client.setRefreshHandler(async () => {
      throw new client.ApiError("invalid refresh", 401);
    });
    await assert.rejects(client.request(url, { auth: true }), { status: 401 });
    assert.equal(resets, 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("a late response cannot replay an old account's operation using a new session", async () => {
  const originalFetch = global.fetch;
  let finishFirst, calls = 0, resets = 0;
  const client = load("src/services/apiClient.js");
  client.setAccessToken("account-a");
  client.setUnauthorizedHandler(() => resets++);
  client.setRefreshHandler(async () => { throw new Error("must not refresh a retired session"); });
  global.fetch = async () => {
    calls++;
    if (calls === 1) return new Promise((resolve) => { finishFirst = resolve; });
    return new Response(JSON.stringify({ data: { owner: "account-b" } }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const pending = client.request("https://test.invalid/iot/requests", { method: "POST", body: {}, auth: true });
    client.setAccessToken(null); // logout
    client.setAccessToken("account-b"); // a different login while the old response is in flight
    finishFirst(new Response(JSON.stringify({ error: "expired" }), { status: 401, headers: { "content-type": "application/json" } }));
    await assert.rejects(pending, { code: "SESSION_CHANGED" });
    assert.equal(calls, 1, "an old mutation must never run as the next user");
    assert.equal(resets, 0, "an old 401 must not log out the next user");
  } finally { global.fetch = originalFetch; }
});

test("an old successful response is discarded after logout", async () => {
  const originalFetch = global.fetch;
  let finish;
  const client = load("src/services/apiClient.js");
  client.setAccessToken("account-a");
  global.fetch = () => new Promise((resolve) => { finish = resolve; });
  try {
    const pending = client.request("https://test.invalid/iot/devices", { auth: true });
    client.setAccessToken(null);
    finish(new Response(JSON.stringify({ data: [{ owner: "account-a" }] }), { status: 200, headers: { "content-type": "application/json" } }));
    await assert.rejects(pending, { code: "SESSION_CHANGED" });
  } finally { global.fetch = originalFetch; }
});

test("a late rejected refresh cannot clear the next account's session", async () => {
  const originalFetch = global.fetch;
  let entered, rejectRefresh, resets = 0;
  const started = new Promise(resolve => { entered = resolve; });
  const client = load("src/services/apiClient.js");
  client.setAccessToken("account-a");
  client.setUnauthorizedHandler(() => resets++);
  client.setRefreshHandler(() => {
    entered();
    return new Promise((_, reject) => { rejectRefresh = reject; });
  });
  global.fetch = async () => new Response(JSON.stringify({ error: "expired" }), { status: 401, headers: { "content-type": "application/json" } });
  try {
    const pending = client.request("https://test.invalid/iot/devices", { auth: true });
    const rejected = assert.rejects(pending, { code: "SESSION_CHANGED" });
    await started;
    client.setAccessToken("account-b");
    rejectRefresh(new client.ApiError("invalid old refresh", 401));
    await rejected;
    assert.equal(resets, 0);
  } finally { global.fetch = originalFetch; }
});
test("associação por código: tela inicial pede o código, sem tokens, e helpers iguais ao Web", () => {
  const native = { StyleSheet: { create: (s) => s } };
  for (const name of ["View", "Text", "TextInput", "Pressable"])
    native[name] = ({ children, accessibilityLabel }) =>
      React.createElement("div", { "aria-label": accessibilityLabel }, children);
  native.Linking = { openURL: () => {} };
  const deps = { "react-native": native, "../../constants/theme": { colors: {}, radii: {}, spacing: {} } };
  const ui = load("src/components/iot/IoTComponents.js", deps);
  const presentation = load("src/components/iot/presentation.js");
  const { IoTPairDevice } = load("src/components/iot/IoTPairDevice.js", {
    ...deps,
    "./IoTComponents": ui,
    "./presentation": presentation,
    "../../services/iotService": { iotService: { post: async () => ({}) } },
  });
  const html = renderToStaticMarkup(React.createElement(IoTPairDevice, { onPaired: () => {} }));
  assert.match(html, /Código exibido no dispositivo/);
  assert.match(html, /10 minutos/);
  assert.match(html, /Usar o simulador/);
  assert.match(html, /Tenho um dispositivo/);
  assert.doesNotMatch(html, /token|JWT|JSON|Azure/i);
  assert.equal(presentation.WOKWI_SIMULATOR_URL, "https://wokwi.com/projects/482083225679215617");
  assert.match(presentation.reconnectHint("DESCONECTADO"), /será reconhecido/);
  assert.equal(
    presentation.sensorLabel({ sensores: [{ sensorId: "t", nome: "Temperatura DHT22", tipo: "temperatura" }] }, { sensorId: "t" }),
    "Temperatura DHT22 · Temperatura",
  );
  assert.equal(presentation.sensorLabel(null, { sensorId: "x", sensorTipo: "umidade" }), "Umidade");
  assert.equal(presentation.formatPairingCode("k7p4qx9m"), "K7P4-QX9M");
  assert.equal(presentation.formatPairingCode("O0I1L"), "");
  assert.equal(presentation.isPairingCodeComplete("K7P4-QX9"), false);
  assert.equal(presentation.connectionStatus("AGUARDANDO_MEDICOES"), "Aguardando medições");
  assert.equal(presentation.connectionStatus("DESCONECTADO"), "Desconectado");
  const web = path.join(__dirname, "..", "..", "Ceos", "src", "presentation", "iot", "presentation.js");
  if (fs.existsSync(web)) {
    const normalize = (f) => fs.readFileSync(f, "utf8").replace(/\r/g, "");
    assert.equal(normalize(path.join(__dirname, "..", "src/components/iot/presentation.js")), normalize(web));
  }
});

test("associação: equipamento reconhecido já vem com a reconexão escolhida", () => {
  const presentation = load("src/components/iot/presentation.js");
  const recognized = presentation.pairingSelection({
    nomeSugerido: "Estacao meteorologica Wokwi",
    recognizedDeviceId: "ceos-sala",
    reconnectable: [
      { deviceId: "ceos-sala", nome: "Estação da sala", recognized: true },
      { deviceId: "ceos-outra", nome: "Outra", recognized: false },
    ],
  });
  assert.equal(recognized.target, "ceos-sala");
  assert.equal(recognized.nome, "Estação da sala");
  assert.equal(recognized.recognized.deviceId, "ceos-sala");
  // API sem o campo (versão antiga) ou aparelho não reconhecido: novo dispositivo.
  for (const preview of [
    { nomeSugerido: "Estação", reconnectable: [{ deviceId: "ceos-old", nome: "Antiga" }] },
    { nomeSugerido: "Estação", recognizedDeviceId: null, reconnectable: [] },
  ]) {
    assert.deepEqual(presentation.pairingSelection(preview), { recognized: null, target: "", nome: "Estação" });
  }
});
