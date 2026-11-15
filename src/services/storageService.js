import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

const ACCESS_TOKEN_KEY = 'ceos_access_token';
const REFRESH_TOKEN_KEY = 'ceos_refresh_token';
const USER_KEY = 'ceos_user';
let pendingMutation = Promise.resolve();

// Serialize writes/deletes: logout must finish after an already-running token
// write. A retired refresh queued behind a new session must never write again.
function mutate(operation, isCurrent = () => true) {
  const pending = pendingMutation.catch(() => {}).then(async () => {
    if (!isCurrent()) return false;
    await operation();
    return isCurrent();
  });
  pendingMutation = pending;
  return pending;
}

export function saveSession({ accessToken, refreshToken, user }, isCurrent) {
  return mutate(() => Promise.all([
    SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken),
    SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken),
    AsyncStorage.setItem(USER_KEY, JSON.stringify(user)),
  ]), isCurrent);
}

export async function getTokens() {
  await pendingMutation.catch(() => {});
  const [accessToken, refreshToken] = await Promise.all([
    SecureStore.getItemAsync(ACCESS_TOKEN_KEY),
    SecureStore.getItemAsync(REFRESH_TOKEN_KEY),
  ]);
  return { accessToken, refreshToken };
}

export function saveUser(user, isCurrent) {
  return mutate(() => AsyncStorage.setItem(USER_KEY, JSON.stringify(user)), isCurrent);
}

export async function getStoredUser() {
  await pendingMutation.catch(() => {});
  const rawUser = await AsyncStorage.getItem(USER_KEY);
  return rawUser ? JSON.parse(rawUser) : null;
}

export function clearSession() {
  return mutate(() => Promise.all([
    SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
    AsyncStorage.removeItem(USER_KEY),
  ]));
}
