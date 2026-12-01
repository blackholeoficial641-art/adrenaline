import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, useColorScheme } from 'react-native';
import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors } from '@/constants/theme';
import { apiGet, imageUri, type ApiList, type Location } from '@/lib/api';

export default function LocationsScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const [locations, setLocations] = useState<Location[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true); else setLoading(true);
    setError('');
    try {
      const result = await apiGet<ApiList<Location>>('/locations?per_page=100');
      setLocations(result.items ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível carregar os locais.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-BR');
    if (!term) return locations;
    return locations.filter((item) =>
      (item.name + ' ' + item.city + ' ' + item.state + ' ' + (item.sports ?? []).map((s) => s.name).join(' '))
        .toLocaleLowerCase('pt-BR').includes(term),
    );
  }, [locations, search]);

  return (
    <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={colors.accent} />}
      >
        <Text style={[styles.brand, { color: colors.text }]}>ADRENALINE<Text style={{ color: colors.accent }}>.</Text></Text>
        <Text style={[styles.kicker, { color: colors.accent }]}>ENCONTRE ONDE PRATICAR</Text>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Locais</Text>
        <TextInput
          accessibilityLabel="Buscar locais"
          accessibilityHint="Filtra os locais por nome, cidade ou esporte"
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar por nome, cidade ou esporte"
          placeholderTextColor={colors.textSecondary}
          style={[styles.search, { backgroundColor: colors.backgroundElement, borderColor: colors.line, color: colors.text }]}
        />

        {error ? (
          <View accessible accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.notice, { backgroundColor: colors.backgroundElement, borderColor: colors.line }]}>
            <Text style={[styles.noticeText, { color: colors.text }]}>{error}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Tentar carregar locais novamente" onPress={() => void load()} style={styles.retry}>
              <Text style={{ color: colors.accent, fontWeight: '800' }}>Tentar novamente</Text>
            </Pressable>
          </View>
        ) : null}
        {loading ? <ActivityIndicator accessibilityLabel="Carregando locais" color={colors.accent} style={styles.loader} /> : null}
        {!loading && filtered.map((location) => {
          const photo = imageUri(location.photos?.[0]?.url);
          return (
            <Link key={location.id} href={{ pathname: '/locations/[id]', params: { id: String(location.id) } }} asChild>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={'Abrir ' + location.name + ', em ' + location.city + ', ' + location.state}
                accessibilityHint="Mostra informações, horários e opção de reserva"
                style={({ pressed }) => [styles.card, { backgroundColor: colors.backgroundElement, borderColor: colors.line }, pressed && styles.pressed]}
              >
                {photo ? <Image source={{ uri: photo }} contentFit="cover" accessibilityRole="image" accessibilityLabel={location.photos?.[0]?.alt || ('Foto de ' + location.name)} style={styles.photo} /> : null}
                <View style={styles.cardBody}>
                  <Text style={[styles.name, { color: colors.text }]}>{location.name}</Text>
                  <Text style={[styles.city, { color: colors.textSecondary }]}>{location.city}/{location.state}</Text>
                  {location.sports?.length ? <Text numberOfLines={1} style={[styles.sports, { color: colors.textSecondary }]}>{location.sports.map((sport) => sport.name).join(' • ')}</Text> : null}
                  <View style={styles.cardFooter}>
                    <Text style={[styles.price, { color: colors.accent }]}>{location.price_note || (location.avg_price ? 'A partir de R$ ' + location.avg_price.toFixed(2).replace('.', ',') : 'Consulte valores')}</Text>
                    <Text style={[styles.arrow, { color: colors.accent }]}>Ver local ›</Text>
                  </View>
                </View>
              </Pressable>
            </Link>
          );
        })}
        {!loading && !error && filtered.length === 0 ? <Text style={[styles.noticeText, { color: colors.textSecondary }]}>{locations.length ? 'Nenhum local corresponde à busca.' : 'Nenhum local disponível.'}</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  content: { padding: 20, paddingBottom: 36, gap: 14 },
  brand: { fontSize: 23, fontWeight: '900', letterSpacing: 1.2 },
  kicker: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  title: { fontSize: 30, fontWeight: '900', marginTop: -8 },
  search: { minHeight: 50, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, fontSize: 14 },
  card: { overflow: 'hidden', borderWidth: 1, borderRadius: 16 },
  photo: { width: '100%', height: 170 },
  cardBody: { padding: 15, gap: 5 },
  name: { fontSize: 17, fontWeight: '800' },
  city: { fontSize: 13 },
  sports: { fontSize: 12, marginTop: 3 },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 8 },
  price: { flex: 1, fontSize: 12, fontWeight: '800' },
  arrow: { fontSize: 12, fontWeight: '800' },
  pressed: { opacity: 0.8 },
  loader: { padding: 20 },
  notice: { borderWidth: 1, borderRadius: 12, padding: 14, gap: 9 },
  noticeText: { fontSize: 14, lineHeight: 20 },
  retry: { alignSelf: 'flex-start', paddingVertical: 5 },
});
