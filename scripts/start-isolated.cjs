// Inicia o Expo SEM falar com a produção: força APIs locais mesmo que .env/.env.local apontem para a Azure.
// Variáveis do shell têm precedência sobre arquivos .env. Uso: npm run start:isolated
const { spawn } = require('node:child_process');

const env = {
  ...process.env,
  EXPO_PUBLIC_LOGIN_API_URL: process.env.CEOS_LOCAL_LOGIN_API_URL || 'http://localhost:8081',
  EXPO_PUBLIC_MATH_API_URL: process.env.CEOS_LOCAL_MATH_API_URL || 'http://localhost:8080',
};

for (const name of ['EXPO_PUBLIC_LOGIN_API_URL', 'EXPO_PUBLIC_MATH_API_URL']) {
  if (/azurewebsites\.net|vercel\.app/i.test(env[name])) {
    console.error(`${name} aponta para produção (${env[name]}); recusado no modo isolado.`);
    process.exit(1);
  }
}

console.log(`[isolado] Login: ${env.EXPO_PUBLIC_LOGIN_API_URL} | Math: ${env.EXPO_PUBLIC_MATH_API_URL}`);
console.log('[isolado] Android Emulator: localhost vira 10.0.2.2 automaticamente; em aparelho físico use CEOS_LOCAL_*_API_URL com o IP da LAN.');

const child = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['expo', 'start', '--port', '8082', ...process.argv.slice(2)], {
  stdio: 'inherit',
  env,
  shell: process.platform === 'win32',
});
child.on('exit', (code) => process.exit(code ?? 0));
