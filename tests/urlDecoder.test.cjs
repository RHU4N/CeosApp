const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Worker } = require('node:worker_threads');
const query = require('query-string');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

test('the CommonJS backport preserves the verified upstream security implementation and license', () => {
  const root = path.dirname(require.resolve('decode-uri-component'));
  const metadata = JSON.parse(fs.readFileSync(path.join(root, 'UPSTREAM.json'), 'utf8'));
  const source = fs.readFileSync(path.join(root, 'index.js'), 'utf8').replaceAll('\r\n', '\n');
  const upstream = source.split('\n// CEOS compatibility:')[0].replace('function decodeUriComponent(', 'export default function decodeUriComponent(');
  assert.equal(createHash('sha256').update(upstream).digest('hex'), metadata.upstreamSourceSha256);
  assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root, 'license'), 'utf8').replaceAll('\r\n', '\n')).digest('hex'), metadata.upstreamLicenseSha256);
  assert.equal(require.resolve('decode-uri-component', { paths: [path.dirname(require.resolve('query-string'))] }), require.resolve('decode-uri-component'));
});

test('the Router query-string consumer retains UTF-8, plus, arrays, flags and request links', () => {
  const parsed = query.parse('name=Jo%C3%A3o+Silva&literal=%2B&sensor=temp&sensor=humid&flag&requestId=a315c61d-d49a-4489-9054-7ef296069e38&bad=%FE%FF');
  assert.equal(parsed.name, 'João Silva');
  assert.equal(parsed.literal, '+');
  assert.deepEqual(parsed.sensor, ['temp', 'humid']);
  assert.equal(parsed.flag, null);
  assert.equal(parsed.requestId, 'a315c61d-d49a-4489-9054-7ef296069e38');
  assert.equal(parsed.bad, '\uFFFD\uFFFD');
  assert.equal(require('decode-uri-component')('a+b'), 'a b');
  assert.throws(() => require('decode-uri-component')(null), TypeError);
  assert.equal(query.parse(query.stringify({ sensor: 'umidade', name: 'São Paulo', literal: '+' })).name, 'São Paulo');
});

test('malformed percent-encoded input completes in an isolated worker through the actual Router consumer', async () => {
  const worker = new Worker(`
    const { parentPort, workerData } = require('node:worker_threads');
    const query = require(workerData.module);
    let payload = '';
    for (let i = 0; i < 32000; i++) payload += '%' + Math.floor(i / 256).toString(16).padStart(2, '0') + '%' + (i % 256).toString(16).padStart(2, '0') + 'x';
    const result = query.parse('input=' + payload + '%zz');
    parentPort.postMessage({ done: typeof result.input === 'string', preservesMalformed: result.input.endsWith('%zz') });
  `, { eval: true, workerData: { module: require.resolve('query-string') } });
  let timer;
  try {
    const result = await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new Error('URL decoder stalled for 10 seconds')), 10000);
      worker.once('message', resolve);
      worker.once('error', reject);
      worker.once('exit', code => { if (code) reject(new Error('decoder worker failed: ' + code)); });
    });
    assert.deepEqual(result, { done: true, preservesMalformed: true });
  } finally { clearTimeout(timer); await worker.terminate(); }
});
