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
    return new URL(`http://${hostUri}`).hostname;
  } catch {
    return null;
  }
}

function resolveApiUrl(configuredUrl, port) {
  const value = configuredUrl || `${localHost}:${port}`;

  try {
    const url = new URL(value);
    const loopbackHosts = ['localhost', '127.0.0.1', '::1', '10.0.2.2'];

    if (Platform.OS !== 'web' && loopbackHosts.includes(url.hostname)) {
      const developmentHost = getExpoDevelopmentHost();
      if (developmentHost) url.hostname = developmentHost;
    }

    return withoutTrailingSlash(url.toString());
  } catch {
    return withoutTrailingSlash(value);
  }
}

export const loginApiUrl = withoutTrailingSlash(
  resolveApiUrl(process.env.EXPO_PUBLIC_LOGIN_API_URL, 8081),
);

export const mathApiUrl = withoutTrailingSlash(
  resolveApiUrl(process.env.EXPO_PUBLIC_MATH_API_URL, 8080),
);
