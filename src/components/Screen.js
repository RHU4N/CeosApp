import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../constants/theme';

export function Screen({ children, style, edges = ['left', 'right'] }) {
  return <SafeAreaView style={[styles.safeArea, style]} edges={edges}>{children}</SafeAreaView>;
}

const styles = StyleSheet.create({ safeArea: { flex: 1, backgroundColor: colors.background } });
