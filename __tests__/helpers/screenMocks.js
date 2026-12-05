// Dublês compartilhados pelos testes de tela: expo-router, contextos, serviços e voz.
// Importe este módulo antes das telas; cada teste ajusta `mockState` conforme o cenário.
const mockState = {
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), setParams: jest.fn() },
  params: {},
  segments: [],
  auth: { user: null, isLoading: false, login: jest.fn(), logout: jest.fn(), updateUser: jest.fn() },
  favorites: { favorites: [], isFavorited: jest.fn(() => false), toggleFavorite: jest.fn(), removeFavorite: jest.fn(), loading: false, error: '', refresh: jest.fn() },
  notifications: { count: 0, notifications: [], markAllRead: jest.fn(), markRead: jest.fn(), refresh: jest.fn() },
  tts: { speak: jest.fn(), stop: jest.fn(), enabled: false, toggle: jest.fn() },
  tabs: null,
  tabScreens: [],
  stack: null,
};

jest.mock('expo-router', () => {
  const React = require('react');
  const { Text, View } = require('react-native');
  function Tabs(props) { mockState.tabs = props; return React.createElement(View, null, props.children); }
  Tabs.Screen = function TabsScreen(props) { mockState.tabScreens.push(props); return null; };
  Tabs.Protected = function TabsProtected({ children }) { return React.createElement(React.Fragment, null, children); };
  function Stack(props) { mockState.stack = props; return null; }
  return {
    useRouter: () => mockState.router,
    useLocalSearchParams: () => mockState.params,
    useSegments: () => mockState.segments,
    useFocusEffect: (callback) => React.useEffect(callback, [callback]),
    Link: ({ children, href, ...props }) => React.createElement(Text, { ...props, accessibilityRole: 'link', accessibilityHint: typeof href === 'string' ? href : href.pathname }, children),
    Stack,
    Tabs,
  };
});

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('../../src/contexts/AuthContext', () => ({ useAuth: () => mockState.auth, AuthProvider: ({ children }) => children }));
jest.mock('../../src/contexts/FavoritesContext', () => ({ useFavorites: () => mockState.favorites, FavoritesProvider: ({ children }) => children }));
jest.mock('../../src/contexts/IoTNotificationContext', () => ({ useIoTNotifications: () => mockState.notifications, IoTNotificationProvider: ({ children }) => children }));
jest.mock('../../src/hooks/useTTS', () => ({ useTTS: () => mockState.tts }));
jest.mock('../../src/services/authService', () => ({ authService: { register: jest.fn(), updateUser: jest.fn(), login: jest.fn(), logout: jest.fn() } }));
jest.mock('../../src/services/userDataService', () => ({
  userDataService: {
    getHistory: jest.fn(), removeHistory: jest.fn(), clearHistory: jest.fn(), saveHistory: jest.fn(),
    getCustomFunctions: jest.fn(), createCustomFunction: jest.fn(), updateCustomFunction: jest.fn(), removeCustomFunction: jest.fn(),
    validateCustomFunction: jest.fn(), executeCustomFunction: jest.fn(),
  },
}));
jest.mock('../../src/services/mathService', () => ({
  mathService: new Proxy({}, { get: (target, key) => { if (!(key in target)) target[key] = jest.fn(); return target[key]; } }),
}));
jest.mock('../../src/services/iotService', () => ({ iotService: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), measurements: jest.fn(), del: jest.fn() } }));

// Telas grandes renderizam muitos componentes; o limite padrão de 5 s é curto em execuções paralelas.
jest.setTimeout(30000);

// Restaura os valores padrão entre testes (as funções simuladas são zeradas pelo clearAllMocks).
function resetMockState() {
  jest.clearAllMocks();
  mockState.params = {};
  mockState.segments = [];
  mockState.auth.user = null;
  mockState.auth.isLoading = false;
  mockState.favorites.favorites = [];
  mockState.favorites.isFavorited.mockImplementation(() => false);
  mockState.notifications.count = 0;
  mockState.tabs = null;
  mockState.tabScreens = [];
  mockState.stack = null;
}

// Aciona o estilo "pressionado" de todos os Pressables (style recebe { pressed }).
function pressStyles(root) {
  root.findAll((node) => typeof node.props?.style === 'function').forEach((node) => {
    node.props.style({ pressed: true });
    node.props.style({ pressed: false });
  });
}

module.exports = { mockState, resetMockState, pressStyles };
