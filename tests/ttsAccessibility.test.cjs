const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'src', 'hooks', 'useTTS.js'),
  'utf8',
);

test('does not initialize native speech from the mobile app', () => {
  assert.doesNotMatch(source, /expo-speech/);
  assert.doesNotMatch(source, /Speech\.speak/);
  assert.match(source, /speak: noop/);
});
