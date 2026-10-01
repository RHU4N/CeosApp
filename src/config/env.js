import { Platform } from 'react-native';

const localHost = Platform.select({
  android: 'http://10.0.2.2',
  default: 'http://localhost',
});

function withoutTrailingSlash(value) {
  return value.replace(/\/+$/, '');
}

export const loginApiUrl = withoutTrailingSlash(
  process.env.EXPO_PUBLIC_LOGIN_API_URL || `${localHost}:8081`,
);

export const mathApiUrl = withoutTrailingSlash(
  process.env.EXPO_PUBLIC_MATH_API_URL || `${localHost}:8080`,
);
