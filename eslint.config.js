const expoConfig = require('eslint-config-expo/flat');
const { defineConfig } = require('eslint/config');

module.exports = defineConfig([
  {
    ignores: ['dist/**', 'web-build/**', '.cache/**', 'node_modules/**'],
  },
  expoConfig,
  { files: ['tests/ttsAccessibility.test.cjs'], languageOptions: { globals: { __dirname: 'readonly' } } },
]);
