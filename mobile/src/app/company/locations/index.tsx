import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '@/constants/theme';
import { apiGet, imageUri, type ApiList, type Location } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function CompanyLocationsScreen() {
  const router = useRouter();
  const { user, token, ready } = useAuth();
  const colors = Colors[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useFocusEffect(useCallback(() => {
    if (!ready) return;
    if (!user || user.role !== 'COMPANY') {
      router.replace('/profile');
      return;
    }
    let active = true;
    setLoading(true);
    setError('');
    void apiGet<ApiList<Location>>('/company/locations', token)
      .then((result) => { if (active) setLocations(result.items ?? []); })
      .catch((e) => { if (active) setError(e instanceof Error ? e.message : 'Não foi possível carregar seus locais.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [ready, user, token, router]));

  return <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.background }]}><ScrollView contentContainerStyle={styles.content}>
    <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.back}><Text style={{ color: colors.accent, fontWeight: '800' }}>‹ Voltar</Text></Pressable>
    <Text style={[styles.kicker, { color: colors.accent }]}>ÁREA DA EMPRESA</Text>
    <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Meus locais</Text>
    <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Escolha um local para atualizar a imagem de capa e as fotos da galeria.</Text>
    {loading ? <ActivityIndicator color={colors.accent} accessibilityLabel="Carregando locais da empresa" /> : null}
    {error ? <View accessibilityRole="alert" style={[styles.panel, { backgroundColor: colors.backgroundElement, borderColor: colors.line }]}><Text style={{ color: colors.text }}>{error}</Text></View> : null}
    {!loading && !error && !locations.length ? <View style={[styles.panel, { backgroundColor: colors.backgroundElement, borderColor: colors.line }]}><Text style={[styles.emptyTitle, { color: colors.text }]}>Nenhum local cadastrado</Text><Text style={{ color: colors.textSecondary }}>Cadastre um local pelo painel web; depois você poderá escolher e trocar as fotos por aqui.</Text></View> : null}
    {locations.map((location) => {
      const thumb = imageUri(location.photos?.[0]?.url);
      return <Pressable key={location.id} accessibilityRole="button" accessibilityLabel={'Gerenciar fotos de ' + location.name} onPress={() => router.push({ pathname: '/company/locations/[id]', params: { id: String(location.id) } })} style={[styles.card, { backgroundColor: colors.backgroundElement, borderColor: colors.line }]}>
        {thumb ? <Image source={{ uri: thumb }} contentFit="cover" accessibilityLabel={'Miniatura de ' + location.name} style={styles.thumbnail} /> : <View style={[styles.thumbnail, styles.noPhoto, { backgroundColor: colors.backgroundSelected }]}><Text style={{ color: colors.textSecondary }}>Sem miniatura</Text></View>}
        <View style={styles.cardText}><Text style={[styles.name, { color: colors.text }]}>{location.name}</Text><Text style={[styles.subtitle, { color: colors.textSecondary }]}>{location.city}/{location.state}</Text><Text style={{ color: colors.accent, fontWeight: '800' }}>Editar fotos ›</Text></View>
      </Pressable>;
    })}
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1 }, content: { padding: 18, paddingBottom: 36, gap: 14 }, back: { paddingVertical: 7, alignSelf: 'flex-start' },
  kicker: { fontSize: 10, fontWeight: '900', letterSpacing: 1.2 }, title: { fontSize: 29, fontWeight: '900', marginTop: -8 }, subtitle: { fontSize: 13, lineHeight: 19 },
  panel: { borderWidth: 1, borderRadius: 14, padding: 15, gap: 8 }, emptyTitle: { fontSize: 17, fontWeight: '900' },
  card: { borderWidth: 1, borderRadius: 15, overflow: 'hidden' }, thumbnail: { width: '100%', height: 170 }, noPhoto: { alignItems: 'center', justifyContent: 'center' },
  cardText: { padding: 13, gap: 5 }, name: { fontSize: 17, fontWeight: '900' },
});
