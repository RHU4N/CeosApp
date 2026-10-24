const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'src', 'hooks', 'useTTS.js'),
  'utf8',
);

test('suppresses Expo Speech while a screen reader is active', () => {
  assert.match(source, /AccessibilityInfo\.isScreenReaderEnabled\(\)/);
  assert.match(source, /screenReaderChanged/);
  assert.match(source, /if \(screenReaderEnabled\) Speech\.stop\(\)/);
  assert.match(source, /if \(enabled && !screenReaderEnabled\) Speech\.speak/);
});
