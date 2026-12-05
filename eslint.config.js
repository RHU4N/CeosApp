const expoConfig = require('eslint-config-expo/flat');
const { defineConfig } = require('eslint/config');
const globals = require('globals');

module.exports = defineConfig([
  {
    ignores: ['dist/**', 'web-build/**', '.cache/**', 'node_modules/**'],
  },
  expoConfig,
  // Testes Jest (jest-expo): globais do Jest e do Node.
  { files: ['__tests__/**/*.js', 'scripts/**/*.cjs'], languageOptions: { globals: { ...globals.jest, ...globals.node } } },
  { files: ['tests/ttsAccessibility.test.cjs'], languageOptions: { globals: { __dirname: 'readonly' } } },
]);
