import { Tabs } from 'expo-router';
import { colors } from '../../constants/theme';

export default function AppTabsLayout() {
  return <Tabs screenOptions={{ headerStyle: { backgroundColor: colors.surface }, headerTitleStyle: { color: colors.text, fontWeight: '700' }, tabBarActiveTintColor: colors.primary, tabBarInactiveTintColor: colors.muted, tabBarStyle: { backgroundColor: colors.surface } }}>
    <Tabs.Screen name="index" options={{ title: 'Início', tabBarLabel: 'Início' }} />
    <Tabs.Screen name="calculators" options={{ title: 'Calculadoras', tabBarLabel: 'Calcular' }} />
    <Tabs.Screen name="history" options={{ title: 'Histórico', tabBarLabel: 'Histórico' }} />
    <Tabs.Screen name="profile" options={{ title: 'Perfil', tabBarLabel: 'Perfil' }} />
    <Tabs.Screen name="favorites" options={{ href: null, title: 'Favoritos' }} />
    <Tabs.Screen name="custom-functions" options={{ href: null, title: 'Funções personalizadas' }} />
  </Tabs>;
}
