import { useEffect } from 'react';
import { View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { LoadingState } from '../components/Feedback';

function NavigationGate() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    if (isLoading) return;
    const inPrivateArea = segments[0] === '(app)' || segments[0] === 'calculator';
    const isPublicScreen = segments[0] === 'login' || segments[0] === 'register';
    if (!user && !isPublicScreen) router.replace('/login');
    if (user && !inPrivateArea) router.replace('/(app)');
  }, [isLoading, user, segments, router]);

  if (isLoading) return <LoadingState label="Restaurando sua sessão..." />;
  return <Stack screenOptions={{ headerShown: false, animation: 'fade' }} />;
}

export default function RootLayout() {
  return <SafeAreaProvider><AuthProvider><View style={{ flex: 1 }}><StatusBar style="dark" /><NavigationGate /></View></AuthProvider></SafeAreaProvider>;
}
