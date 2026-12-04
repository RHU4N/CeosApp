import { Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

const symbols = {
  home: { ios: 'house.fill', android: 'home', web: 'home' },
  calculator: { ios: 'function', android: 'calculate', web: 'calculate' },
  history: { ios: 'clock.arrow.circlepath', android: 'history', web: 'history' },
  account: { ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' },
  math: { ios: 'function', android: 'calculate', web: 'calculate' },
  physics: { ios: 'atom', android: 'science', web: 'science' },
  chemistry: { ios: 'flask.fill', android: 'biotech', web: 'biotech' },
};

const fallbackLabels = { math: 'M', physics: 'F', chemistry: 'Q' };

export function AppIcon({ name, color, size = 24 }) {
  const fallback = fallbackLabels[name]
    ? <Text style={{ color, fontSize: size * 0.7, fontWeight: '800' }}>{fallbackLabels[name]}</Text>
    : null;

  // Ícone decorativo: no Android o símbolo é um glifo de fonte num Text, que o TalkBack juntava ao rótulo (", Início").
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <SymbolView name={symbols[name] || symbols.home} tintColor={color} size={size} fallback={fallback} />
    </View>
  );
}
