import { Platform } from 'react-native';
import Constants from 'expo-constants';

const localHost = Platform.select({
  android: 'http://10.0.2.2',
  default: 'http://localhost',
});

function withoutTrailingSlash(value) {
  return value.replace(/\/+$/, '');
}

function getExpoDevelopmentHost() {
  const hostUri = Constants.expoConfig?.hostUri || Constants.expoGoConfig?.debuggerHost;
  if (!hostUri) return null;

  try {
    const address = hostUri.includes('://') ? hostUri : `http://${hostUri}`;
    return new URL(address).hostname;
  } catch {
    return hostUri.replace(/^[a-z]+:\/\//i, '').split(/[/:]/)[0] || null;
  }
}

function resolveApiUrl(configuredUrl, port, productionUrl) {
  const value = configuredUrl || (Platform.OS !== 'web' && !__DEV__ ? productionUrl : `${localHost}:${port}`);

  try {
    const url = new URL(value);
    const loopbackHosts = ['localhost', '127.0.0.1', '::1', '10.0.2.2'];

    if (Platform.OS !== 'web' && loopbackHosts.includes(url.hostname)) {
      // 10.0.2.2 is Android Emulator's stable alias for the host machine.
      // Never replace it with Expo's debugger host (which can be 127.0.0.1
      // from the emulator's perspective and would point back to the device).
      if (Platform.OS === 'android') {
        url.hostname = '10.0.2.2';
      } else {
        const developmentHost = getExpoDevelopmentHost();
        if (developmentHost) {
          url.hostname = developmentHost;
        } else if (!__DEV__) {
          return productionUrl;
        }
      }
    }

    return withoutTrailingSlash(url.toString());
  } catch {
    return withoutTrailingSlash(value);
  }
}

export const loginApiUrl = withoutTrailingSlash(
  resolveApiUrl(process.env.EXPO_PUBLIC_LOGIN_API_URL, 8081, 'https://ceos-loginapi.vercel.app'),
);

export const mathApiUrl = withoutTrailingSlash(
  resolveApiUrl(process.env.EXPO_PUBLIC_MATH_API_URL, 8080, 'https://ceos-mathapi.vercel.app'),
);

if (__DEV__ && /azurewebsites\.net|ceos-(loginapi|mathapi)\.vercel\.app/i.test(`${loginApiUrl} ${mathApiUrl}`)) {
  // Aviso apenas informativo: em desenvolvimento, cadastro/histórico/favoritos gravam dados reais.
  // Use `npm run start:isolated` para trabalhar com APIs locais.
  console.warn('[CEOS] Modo desenvolvimento apontando para a PRODUÇÃO (' + loginApiUrl + '). Use "npm run start:isolated" para não gravar dados reais.');
}
