import { Tabs, useRouter } from 'expo-router';
import { colors } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { CeosHeader } from '../../components/CeosHeader';
import { AppIcon } from '../../components/AppIcon';

export default function AppTabsLayout() {
  const { user } = useAuth();
  const router = useRouter();
  const tabIcon = (routeName, color, size) => <AppIcon name={routeName === 'index' ? 'home' : routeName === 'calculators' ? 'calculator' : routeName === 'history' ? 'history' : 'account'} color={color} size={size} />;
  return <Tabs screenOptions={({ route }) => ({ header: () => <CeosHeader />, tabBarActiveTintColor: colors.chemistry, tabBarInactiveTintColor: colors.muted, tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, paddingTop: 4 }, tabBarIcon: ({ color, size }) => tabIcon(route.name, color, size) })}>
    <Tabs.Screen name="index" options={{ title: 'Início', tabBarLabel: 'Início' }} />
    <Tabs.Screen name="calculators" options={{ title: 'Calculadoras', tabBarLabel: 'Calcular' }} />
    {/* Telas com dados da conta: sem sessão o navegador não entra nelas (vai para o Início) e, ao sair da conta,
        tira-as do histórico sozinho. Antes, a tela montava e o NavigationGate redirecionava durante a montagem,
        o que derrubava o build de release (Fabric: "The specified child already has a parent"). */}
    <Tabs.Protected guard={!!user}>
      <Tabs.Screen name="history" options={{ href: user ? undefined : null, title: 'Histórico', tabBarLabel: 'Histórico' }} />
      <Tabs.Screen name="iot" options={{ href: user ? undefined : null, title: 'Meu IoT', tabBarLabel: 'IoT' }} />
      <Tabs.Screen name="favorites" options={{ href: null, title: 'Favoritos' }} />
      <Tabs.Screen name="custom-functions" options={{ href: null, title: 'Funções personalizadas' }} />
    </Tabs.Protected>
    <Tabs.Screen
      name="profile"
      options={{ title: user ? 'Perfil' : 'Entrar', tabBarLabel: user ? 'Perfil' : 'Entrar' }}
      listeners={{
        // Deslogado, a aba "Entrar" vai direto ao login. Montar a tela privada e redirecionar em seguida
        // (NavigationGate) derrubava o app no build de release (Fabric: "View already has a parent").
        tabPress: (event) => {
          if (!user) {
            event.preventDefault();
            router.push('/login');
          }
        },
      }}
    />
  </Tabs>;
}
