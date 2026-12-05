import { useEffect } from 'react';
import { View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { FavoritesProvider } from '../contexts/FavoritesContext';
import { LoadingState } from '../components/Feedback';
import { IoTNotificationProvider } from '../contexts/IoTNotificationContext';

function NavigationGate() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    if (isLoading) return;
    // As telas com dados da conta são protegidas no layout (app) com Tabs.Protected; o Perfil sem sessão mostra o
    // convite para entrar. Não redirecionar aqui: trocar de rota enquanto a tela privada monta derrubava o app.
    // Evita que a rota raiz, que não tem uma tela própria, fique em branco.
    if (segments.length === 0 || segments[0] === 'index') router.replace('/(app)');
  }, [isLoading, user, segments, router]);

  if (isLoading) return <LoadingState label="Restaurando sua sessão..." />;
  return <Stack screenOptions={{ headerShown: false, animation: 'fade' }} />;
}

export default function RootLayout() {
  return <SafeAreaProvider><AuthProvider><FavoritesProvider><IoTNotificationProvider><View style={{ flex: 1 }}><StatusBar style="light" /><NavigationGate /></View></IoTNotificationProvider></FavoritesProvider></AuthProvider></SafeAreaProvider>;
}
