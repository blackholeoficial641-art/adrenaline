import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, useColorScheme } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors } from '@/constants/theme';
import { apiGet, type ApiList, type Category, type Sport } from '@/lib/api';

export default function ExploreScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const params = useLocalSearchParams<{ category?: string }>();
  const [sports, setSports] = useState<Sport[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState(params.category ?? 'all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true); else setLoading(true);
    setError('');
    try {
      const results = await Promise.all([
        apiGet<ApiList<Sport>>('/sports?per_page=100'),
        apiGet<ApiList<Category>>('/categories'),
      ]);
      setSports(results[0].items ?? []);
      setCategories(results[1].items ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível carregar os esportes.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (params.category) setSelectedCategory(params.category); }, [params.category]);

  const filteredSports = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-BR');
    return sports.filter((sport) => {
      const ids = (sport.categories ?? []).map((category) => String(category.id));
      if (sport.category) ids.push(String(sport.category.id));
      const categoryMatches = selectedCategory === 'all' || ids.includes(selectedCategory);
      const termMatches = !term || (sport.name + ' ' + (sport.description ?? '')).toLocaleLowerCase('pt-BR').includes(term);
      return categoryMatches && termMatches;
    });
  }, [sports, search, selectedCategory]);

  return (
    <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={colors.accent} />}
      >
        <Text style={[styles.brand, { color: colors.text }]}>ADRENALINE<Text style={{ color: colors.accent }}>.</Text></Text>
        <Text style={[styles.kicker, { color: colors.accent }]}>ENCONTRE SUA PRÓXIMA ATIVIDADE</Text>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Esportes</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Busque modalidades e encontre algo novo para experimentar.</Text>

        <TextInput
          accessibilityLabel="Buscar esporte"
          accessibilityHint="Digite o nome de uma modalidade para filtrar a lista"
          placeholder="Ex.: escalada, vôlei, surf"
          placeholderTextColor={colors.textSecondary}
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
          style={[styles.searchInput, { backgroundColor: colors.backgroundElement, borderColor: colors.line, color: colors.text }]}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mostrar todos os esportes"
            accessibilityState={{ selected: selectedCategory === 'all' }}
            onPress={() => setSelectedCategory('all')}
            style={[styles.filter, { backgroundColor: selectedCategory === 'all' ? colors.accent : colors.backgroundElement, borderColor: selectedCategory === 'all' ? colors.accent : colors.line }]}
          >
            <Text style={[styles.filterText, { color: selectedCategory === 'all' ? '#FFFFFF' : colors.text }]}>Todos</Text>
          </Pressable>
          {categories.map((category) => {
            const active = selectedCategory === String(category.id);
            return (
              <Pressable
                key={category.id}
                accessibilityRole="button"
                accessibilityLabel={'Filtrar por ' + category.name}
                accessibilityState={{ selected: active }}
                onPress={() => setSelectedCategory(String(category.id))}
                style={[styles.filter, { backgroundColor: active ? colors.accent : colors.backgroundElement, borderColor: active ? colors.accent : colors.line }]}
              >
                <Text style={[styles.filterText, { color: active ? '#FFFFFF' : colors.text }]}>{category.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {error ? (
          <View accessible accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.notice, { backgroundColor: colors.backgroundElement, borderColor: colors.line }]}>
            <Text style={[styles.noticeText, { color: colors.text }]}>{error}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Tentar carregar os esportes novamente" onPress={() => void load()} style={styles.retry}>
              <Text style={{ color: colors.accent, fontWeight: '800' }}>Tentar novamente</Text>
            </Pressable>
          </View>
        ) : null}
        {loading ? <ActivityIndicator accessibilityLabel="Carregando esportes" color={colors.accent} style={styles.loader} /> : null}
        {!loading && !error && filteredSports.map((sport) => (
          <View key={sport.id} style={[styles.sportCard, { backgroundColor: colors.backgroundElement, borderColor: colors.line }]}>
            <View style={styles.sportTitleRow}>
              <Text style={[styles.sportIcon, { color: colors.accent }]} aria-hidden>⚡</Text>
              <Text style={[styles.sportName, { color: colors.text }]}>{sport.name}</Text>
            </View>
            {sport.description ? <Text style={[styles.sportDescription, { color: colors.textSecondary }]}>{sport.description}</Text> : null}
            <Text style={[styles.sportMeta, { color: colors.textSecondary }]}>
              {(sport.category?.name || sport.categories?.[0]?.name || 'Esporte') + (sport.difficulty ? ' • ' + sport.difficulty : '')}
            </Text>
          </View>
        ))}
        {!loading && !error && filteredSports.length === 0 ? (
          <View accessible accessibilityRole="text" style={[styles.notice, { backgroundColor: colors.backgroundElement, borderColor: colors.line }]}>
            <Text style={[styles.noticeText, { color: colors.text }]}>Nenhum esporte encontrado com esses filtros.</Text>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  content: { padding: 20, paddingBottom: 32, gap: 12 },
  brand: { fontSize: 23, fontWeight: '900', letterSpacing: 1.2, marginBottom: 10 },
  kicker: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  title: { fontSize: 30, fontWeight: '900', marginTop: -6 },
  subtitle: { fontSize: 14, lineHeight: 20, marginBottom: 4 },
  searchInput: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, minHeight: 50, fontSize: 15 },
  filters: { gap: 8, paddingVertical: 3 },
  filter: { borderWidth: 1, borderRadius: 22, paddingVertical: 9, paddingHorizontal: 14 },
  filterText: { fontSize: 12, fontWeight: '700' },
  loader: { padding: 20 },
  notice: { borderWidth: 1, borderRadius: 12, padding: 14, gap: 10 },
  noticeText: { fontSize: 14, lineHeight: 20 },
  retry: { alignSelf: 'flex-start', paddingVertical: 5 },
  sportCard: { borderWidth: 1, borderRadius: 14, padding: 15, gap: 9 },
  sportTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  sportIcon: { fontSize: 18 },
  sportName: { flex: 1, fontSize: 17, fontWeight: '800' },
  sportDescription: { fontSize: 13, lineHeight: 19 },
  sportMeta: { fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
});
