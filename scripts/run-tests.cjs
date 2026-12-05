// `npm test` roda os testes node:test existentes (tests/*.test.cjs) e a suíte Jest (jest-expo).
// Argumentos extras, como `--coverage`, vão para o Jest, que mede a cobertura de src/, App.js e index.js.
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const run = (cmd, args) => spawnSync(cmd, args, { stdio: 'inherit', shell: false }).status ?? 1;
const nodeStatus = run(process.execPath, ['--test', 'tests/**/*.test.cjs']);
const jestBin = path.join(__dirname, '..', 'node_modules', 'jest', 'bin', 'jest.js');
const jestStatus = run(process.execPath, [jestBin, ...process.argv.slice(2)]);
process.exit(nodeStatus || jestStatus);
