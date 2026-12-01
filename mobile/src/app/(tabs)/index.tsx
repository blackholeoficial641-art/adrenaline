import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors } from '@/constants/theme';
import { apiGet, imageUri, type ApiList, type Category, type Location } from '@/lib/api';

export default function HomeScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true); else setLoading(true);
    setError('');
    try {
      const results = await Promise.all([
        apiGet<ApiList<Category>>('/categories'),
        apiGet<ApiList<Location>>('/locations?per_page=4'),
      ]);
      setCategories(results[0].items ?? []);
      setLocations(results[1].items ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível carregar o catálogo.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  return (
    <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={colors.accent} />}
      >
        <View style={styles.topBar}>
          <Text accessibilityRole="header" style={[styles.brand, { color: colors.text }]}>ADRENALINE<Text style={{ color: colors.accent }}>.</Text></Text>
          <Text style={[styles.topLabel, { color: colors.textSecondary }]}>DESCUBRA • EXPLORE • SUPERE</Text>
        </View>

        <View style={[styles.hero, { backgroundColor: colors.hero }]}>
          <Text style={styles.eyebrow}>SEU PRÓXIMO DESAFIO COMEÇA AQUI</Text>
          <Text accessibilityRole="header" style={styles.heroTitle}>Encontre o seu esporte.</Text>
          <Text style={styles.heroBody}>Explore atividades, encontre lugares para praticar e viva novas experiências.</Text>
          <Link href="/explore" asChild>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Explorar esportes"
              accessibilityHint="Abre o catálogo de esportes"
              style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
            >
              <Text style={styles.primaryButtonText}>Explorar esportes</Text>
              <Text aria-hidden style={styles.buttonArrow}>›</Text>
            </Pressable>
          </Link>
        </View>

        <View style={styles.shortcuts}>
          {[
            { href: '/events', icon: '🎟️', label: 'Eventos' },
            { href: '/shop', icon: '🛍️', label: 'Loja' },
            { href: '/quiz', icon: '🧭', label: 'Fazer o quiz' },
          ].map((item) => (
            <Link key={item.href} href={item.href as '/events' | '/shop' | '/quiz'} asChild>
              <Pressable accessibilityRole="button" accessibilityLabel={item.label} style={[styles.shortcut, { backgroundColor: colors.backgroundElement, borderColor: colors.line }]}>
                <Text style={styles.shortcutIcon}>{item.icon}</Text><Text style={[styles.shortcutLabel, { color: colors.text }]}>{item.label}</Text>
              </Pressable>
            </Link>
          ))}
        </View>

        {error ? (
          <View accessible accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.messageBox, { backgroundColor: colors.backgroundElement, borderColor: colors.line }]}>
            <Text style={[styles.messageTitle, { color: colors.text }]}>Não conectou ao catálogo</Text>
            <Text style={[styles.messageBody, { color: colors.textSecondary }]}>{error}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Tentar carregar novamente" onPress={() => void load()} style={[styles.retryButton, { borderColor: colors.accent }]}>
              <Text style={[styles.retryText, { color: colors.accent }]}>Tentar novamente</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.sectionHeading}>
          <View>
            <Text style={[styles.kicker, { color: colors.accent }]}>COMECE POR AQUI</Text>
            <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.text }]}>Categorias</Text>
          </View>
          <Link href="/explore" accessibilityRole="link" accessibilityLabel="Ver todos os esportes" style={[styles.textLink, { color: colors.accent }]}>Ver tudo</Link>
        </View>

        {loading ? <ActivityIndicator accessibilityLabel="Carregando categorias" color={colors.accent} style={styles.loader} /> : (
          <View style={styles.categoryGrid}>
            {categories.slice(0, 8).map((category) => (
              <Link key={category.id} href={{ pathname: '/explore', params: { category: String(category.id) } }} asChild>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={'Categoria ' + category.name}
                  accessibilityHint="Filtra o catálogo por esta categoria"
                  style={({ pressed }) => [styles.categoryCard, { backgroundColor: colors.backgroundElement, borderColor: colors.line }, pressed && styles.pressed]}
                >
                  <Text aria-hidden style={styles.categoryIcon}>{category.icon || '⚡'}</Text>
                  <Text style={[styles.categoryName, { color: colors.text }]}>{category.name}</Text>
                  {category.description ? <Text numberOfLines={2} style={[styles.categoryDescription, { color: colors.textSecondary }]}>{category.description}</Text> : null}
                </Pressable>
              </Link>
            ))}
            {!categories.length && !error ? <Text style={[styles.messageBody, { color: colors.textSecondary }]}>Nenhuma categoria disponível agora.</Text> : null}
          </View>
        )}

        <View style={styles.sectionHeading}>
          <View>
            <Text style={[styles.kicker, { color: colors.accent }]}>PARA SUA PRÓXIMA AVENTURA</Text>
            <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.text }]}>Locais em destaque</Text>
          </View>
          <Link href="/locations" accessibilityRole="link" accessibilityLabel="Ver todos os locais" style={[styles.textLink, { color: colors.accent }]}>Ver todos</Link>
        </View>

        {locations.map((location) => {
          const photo = imageUri(location.photos?.[0]?.url);
          return (
            <Link key={location.id} href={{ pathname: '/locations/[id]', params: { id: String(location.id) } }} asChild>
              <Pressable accessibilityRole="button" accessibilityLabel={'Abrir local ' + location.name} accessibilityHint="Abre os detalhes e horários disponíveis">
                <View style={[styles.locationCard, { backgroundColor: colors.backgroundElement, borderColor: colors.line }]}>
              {photo ? (
                <Image source={{ uri: photo }} contentFit="cover" accessibilityRole="image" accessibilityLabel={location.photos?.[0]?.alt || ('Foto de ' + location.name)} style={styles.locationImage} />
              ) : <View style={[styles.locationImage, { backgroundColor: colors.backgroundSelected }]} />}
              <View style={styles.locationInfo}>
                <Text style={[styles.locationName, { color: colors.text }]}>{location.name}</Text>
                <Text style={[styles.locationPlace, { color: colors.textSecondary }]}>{location.city}/{location.state}</Text>
                {location.sports?.length ? <Text numberOfLines={1} style={[styles.locationSports, { color: colors.textSecondary }]}>{location.sports.map((sport) => sport.name).join(' • ')}</Text> : null}
              </View>
                </View>
              </Pressable>
            </Link>
          );
        })}
        {!loading && !locations.length && !error ? <Text style={[styles.messageBody, { color: colors.textSecondary }]}>Os locais aparecerão aqui quando estiverem disponíveis.</Text> : null}
        <Text style={[styles.footerNote, { color: colors.textSecondary }]}>Adrenaline · descubra sua próxima experiência.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  content: { padding: 20, paddingBottom: 36, gap: 18 },
  topBar: { gap: 4, paddingVertical: 4 },
  brand: { fontSize: 25, fontWeight: '900', letterSpacing: 1.4 },
  topLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1.1 },
  hero: { borderRadius: 22, padding: 22, gap: 13 },
  eyebrow: { color: '#FF9A68', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  heroTitle: { color: '#FFFFFF', fontSize: 34, fontWeight: '900', lineHeight: 39, maxWidth: 310 },
  heroBody: { color: '#D3DDE3', fontSize: 15, lineHeight: 22 },
  primaryButton: { minHeight: 50, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, borderRadius: 12, backgroundColor: '#FB5607' },
  primaryButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  buttonArrow: { color: '#FFFFFF', fontSize: 24, lineHeight: 25, marginTop: -2 },
  pressed: { opacity: 0.78, transform: [{ scale: 0.99 }] },
  messageBox: { borderWidth: 1, borderRadius: 14, padding: 16, gap: 9 },
  messageTitle: { fontSize: 16, fontWeight: '800' },
  messageBody: { fontSize: 13, lineHeight: 19 },
  retryButton: { alignSelf: 'flex-start', borderWidth: 1, borderRadius: 9, paddingHorizontal: 13, paddingVertical: 9 },
  retryText: { fontSize: 13, fontWeight: '800' },
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  shortcut: { minHeight: 58, flexGrow: 1, flexBasis: '30%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderWidth: 1, borderRadius: 13, paddingHorizontal: 9 },
  shortcutIcon: { fontSize: 18 },
  shortcutLabel: { fontSize: 12, fontWeight: '800' },
  sectionHeading: { marginTop: 10, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
  kicker: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  sectionTitle: { marginTop: 4, fontSize: 22, fontWeight: '800' },
  textLink: { fontSize: 13, fontWeight: '800', paddingVertical: 6 },
  loader: { padding: 18 },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  categoryCard: { width: '48%', minHeight: 136, borderWidth: 1, borderRadius: 15, padding: 14, gap: 7 },
  categoryIcon: { fontSize: 21 },
  categoryName: { fontSize: 15, fontWeight: '800' },
  categoryDescription: { fontSize: 12, lineHeight: 17 },
  locationCard: { overflow: 'hidden', borderWidth: 1, borderRadius: 15 },
  locationImage: { width: '100%', height: 150 },
  locationInfo: { padding: 14, gap: 4 },
  locationName: { fontSize: 16, fontWeight: '800' },
  locationPlace: { fontSize: 13 },
  locationSports: { marginTop: 2, fontSize: 12 },
  footerNote: { textAlign: 'center', fontSize: 12, marginTop: 10 },
});

