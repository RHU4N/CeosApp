import { useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CeosFooter } from '../../components/CeosFooter';
import { FormInput } from '../../components/FormInput';
import { Screen } from '../../components/Screen';
import {
  areas,
  calculators,
  getArea,
} from '../../constants/calculatorCatalog';
import { colors, getAreaTheme, shadow } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export default function CalculatorsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { area: rawAreaKey } = useLocalSearchParams();
  const areaKey = Array.isArray(rawAreaKey) ? rawAreaKey[0] : rawAreaKey;
  const selected = getArea(areaKey);

  const [query, setQuery] = useState('');
  const normalizedQuery = normalizeText(query);

  const visible = useMemo(() => {
    const byArea = selected
      ? calculators.filter((item) => item.area === selected.key)
      : calculators;

    if (!normalizedQuery) return byArea;

    return byArea.filter((item) => {
      const haystack = normalizeText(
        `${item.title} ${item.detail} ${item.subarea || ''} ${getArea(item.area)?.title || ''}`,
      );
      return haystack.includes(normalizedQuery);
    });
  }, [selected, normalizedQuery]);

  const showCustomFunctionsShortcut = useMemo(() => {
    if (selected && selected.key !== 'matematica') return false;
    if (!normalizedQuery) return true;
    return normalizeText(
      'funcoes personalizadas formulas proprias matematica criar editar executar',
    ).includes(normalizedQuery);
  }, [selected, normalizedQuery]);

  const heading = selected?.title || 'Ambiente de Estudo';
  const subheading = selected
    ? `Escolha uma das ferramentas de ${selected.title} para acessar fórmulas e cálculos:`
    : 'Escolha uma matéria ou pesquise para acessar fórmulas e ferramentas.';

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.breadcrumb}>
          <Text style={styles.breadcrumbText}>Céos</Text>
          <Text style={styles.separator}>›</Text>
          <Text style={styles.breadcrumbCurrent}>{heading}</Text>
        </View>

        <Text style={styles.title}>{heading}</Text>
        <Text style={styles.subtitle}>{subheading}</Text>

        <FormInput
          accessibilityLabel="Buscar calculadora"
          placeholder="Buscar por nome, descrição ou subárea (ex.: Termologia)"
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filters}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Filtrar: todas as áreas"
            accessibilityState={{ selected: !selected }}
            onPress={() => router.setParams({ area: '' })}
            style={[styles.filter, !selected && styles.filterActive]}
          >
            <Text
              style={[styles.filterText, !selected && styles.filterTextActive]}
            >
              Todas
            </Text>
          </Pressable>
          {areas.map((area) => (
            <Pressable
              key={area.key}
              accessibilityRole="button"
              accessibilityLabel={`Filtrar: ${area.title}`}
              accessibilityState={{ selected: selected?.key === area.key }}
              onPress={() => router.setParams({ area: area.key })}
              style={[
                styles.filter,
                selected?.key === area.key && {
                  backgroundColor: area.color,
                  borderColor: area.color,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterText,
                  selected?.key === area.key && styles.filterTextActive,
                ]}
              >
                {area.title}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={styles.grid}>
          {/* Funções do usuário primeiro: no fim da lista, depois das 12 calculadoras, ninguém achava. */}
          {showCustomFunctionsShortcut ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/(app)/custom-functions')}
              style={({ pressed }) => [
                styles.card,
                styles.customCard,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.customIconBox}>
                <Text style={styles.customIcon}>ƒ(x)</Text>
              </View>
              <View style={styles.cardBody}>
                <View style={[styles.subareaBadge, styles.customBadge]}>
                  <Text style={styles.customBadgeText}>
                    {user ? 'Minha conta' : 'Requer login'}
                  </Text>
                </View>
                <Text style={[styles.cardTitle, { color: colors.primaryDark }]}>
                  Funções Personalizadas
                </Text>
                <Text style={styles.cardDetail}>
                  Crie, valide e execute suas próprias fórmulas no CEOS.
                </Text>
                <Text style={[styles.open, { color: colors.primaryDark }]}>
                  {user ? 'Abrir funções ›' : 'Entrar e abrir ›'}
                </Text>
              </View>
            </Pressable>
          ) : null}
          {visible.map((item) => {
            const area = getArea(item.area);
            const areaTheme = getAreaTheme(item.area);
            return (
              <Pressable
                key={item.key}
                disabled={item.disabled}
                accessibilityRole="button"
                accessibilityLabel={`${item.title}. ${item.detail}${item.disabled ? '. Em breve' : ''}`}
                accessibilityHint={item.disabled ? undefined : 'Abre a ferramenta'}
                onPress={() =>
                  router.push(item.route || `/calculator/${item.key}`)
                }
                style={({ pressed }) => [
                  styles.card,
                  { borderColor: area.color },
                  item.disabled && styles.disabled,
                  pressed && !item.disabled && styles.pressed,
                ]}
              >
                <Image
                  source={item.image}
                  style={styles.image}
                  resizeMode="cover"
                />
                <View style={styles.cardBody}>
                  {item.subarea ? (
                    <View
                      style={[
                        styles.subareaBadge,
                        { backgroundColor: areaTheme.soft },
                      ]}
                    >
                      <Text
                        style={[
                          styles.subareaText,
                          { color: areaTheme.dark },
                        ]}
                      >
                        {item.subarea}
                      </Text>
                    </View>
                  ) : null}
                  <Text style={[styles.cardTitle, { color: area.color }]}>
                    {item.title}
                  </Text>
                  <Text style={styles.cardDetail}>{item.detail}</Text>
                  {item.disabled ? (
                    <Text style={styles.soon}>Em breve</Text>
                  ) : (
                    <Text style={[styles.open, { color: area.color }]}>
                      Abrir ferramenta ›
                    </Text>
                  )}
                </View>
              </Pressable>
            );
          })}

        </View>

        {!visible.length && !showCustomFunctionsShortcut ? (
          <View style={styles.emptySearch}>
            <Text style={styles.emptyTitle}>Nenhuma calculadora encontrada</Text>
            <Text style={styles.emptyDetail}>
              Tente limpar a busca ou trocar a matéria selecionada.
            </Text>
          </View>
        ) : null}

        <CeosFooter />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, padding: 20, paddingBottom: 0, gap: 10 },
  breadcrumb: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 7,
    marginTop: 2,
  },
  breadcrumbText: { color: colors.chemistry, fontSize: 13, fontWeight: '700' },
  separator: { color: colors.muted },
  breadcrumbCurrent: { color: colors.muted, fontSize: 13 },
  title: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 5,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
  },
  filters: { gap: 8, paddingVertical: 8 },
  filter: {
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    minHeight: 38,
    borderRadius: 19,
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  filterActive: {
    backgroundColor: colors.chemistry,
    borderColor: colors.chemistry,
  },
  filterText: { color: colors.text, fontWeight: '700' },
  filterTextActive: { color: colors.white },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  card: {
    width: '48%',
    minHeight: 300,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 2,
    ...shadow,
  },
  customCard: {
    borderColor: colors.primary,
  },
  customIconBox: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customIcon: {
    color: colors.primaryDark,
    fontSize: 34,
    fontWeight: '800',
  },
  image: {
    width: '100%',
    height: undefined,
    aspectRatio: 4 / 3,
    backgroundColor: colors.surfaceMuted,
  },
  cardBody: { flex: 1, gap: 7, padding: 12, justifyContent: 'space-between' },
  subareaBadge: {
    alignSelf: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  subareaText: { fontSize: 11, fontWeight: '800' },
  customBadge: { backgroundColor: colors.primarySoft },
  customBadgeText: {
    color: colors.primaryDark,
    fontSize: 11,
    fontWeight: '800',
  },
  cardTitle: { fontSize: 16, fontWeight: '800', textAlign: 'center' },
  cardDetail: {
    color: '#555',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  open: {
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 3,
  },
  soon: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 3,
  },
  disabled: { opacity: 0.52 },
  pressed: { opacity: 0.76, transform: [{ scale: 0.99 }] },
  emptySearch: { alignItems: 'center', paddingVertical: 28, gap: 6 },
  emptyTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  emptyDetail: { color: colors.muted, textAlign: 'center' },
});
