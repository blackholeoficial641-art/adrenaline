import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useColorScheme } from 'react-native';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '@/constants/theme';
import { apiGet, type ApiList } from '@/lib/api';
type EventItem = { id: number; name: string; description?: string; image_url?: string; starts_at: string; price: number; capacity: number; spots_left: number; sport: { id: number; name: string }; location: { id: number; name: string; city: string; state: string } };
function money(n: number) { return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
export default function EventsScreen() {
  const scheme = useColorScheme(); const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const [items, setItems] = useState<EventItem[]>([]); const [query, setQuery] = useState(''); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  useEffect(() => { let active = true; void apiGet<ApiList<EventItem>>('/events?per_page=100').then(d => { if (active) setItems(d.items ?? []); }).catch(e => { if (active) setError(e instanceof Error ? e.message : 'Não foi possível carregar os eventos.'); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, []);
  const shown = items.filter(x => (x.name + ' ' + x.location.city + ' ' + x.sport.name).toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR')));
  return <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.background }]}><ScrollView contentContainerStyle={styles.content}>
    <Text style={[styles.brand, { color: colors.text }]}>ADRENALINE<Text style={{ color: colors.accent }}>.</Text></Text>
    <Text style={[styles.kicker, { color: colors.accent }]}>AGENDA</Text><Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Eventos</Text>
    <Text style={[styles.sub, { color: colors.textSecondary }]}>Festivais, campeonatos e experiências para sua próxima aventura.</Text>
    <TextInput accessibilityLabel="Buscar eventos" value={query} onChangeText={setQuery} placeholder="Buscar por evento, esporte ou cidade" placeholderTextColor={colors.textSecondary} style={[styles.search, { color: colors.text, backgroundColor: colors.backgroundElement, borderColor: colors.line }]} />
    {loading ? <ActivityIndicator accessibilityLabel="Carregando eventos" color={colors.accent} /> : null}
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {!loading && shown.map(event => <Link key={event.id} href={{ pathname: '/events/[id]', params: { id: String(event.id) } }} asChild>
      <Pressable accessibilityRole="button" accessibilityLabel={'Ver evento ' + event.name} style={[styles.card, { backgroundColor: colors.backgroundElement, borderColor: colors.line }]}>
        <Text style={[styles.date, { color: colors.accent }]}>{new Date(event.starts_at).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' })} · {new Date(event.starts_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</Text>
        <Text style={[styles.name, { color: colors.text }]}>{event.name}</Text>
        <Text style={[styles.sub, { color: colors.textSecondary }]}>{event.location.name} · {event.location.city}/{event.location.state} · {event.sport.name}</Text>
        <View style={styles.row}><Text style={[styles.price, { color: colors.text }]}>{money(event.price)} / pessoa</Text><Text style={{ color: colors.accent, fontWeight: '800' }}>{event.spots_left} vagas ›</Text></View>
      </Pressable>
    </Link>)}
    {!loading && !shown.length && !error ? <Text style={[styles.sub, { color: colors.textSecondary }]}>Não há eventos para essa busca.</Text> : null}
  </ScrollView></SafeAreaView>;
}
const styles = StyleSheet.create({ safe: { flex: 1 }, content: { padding: 20, paddingBottom: 40, gap: 13 }, brand: { fontSize: 23, fontWeight: '900' }, kicker: { fontSize: 10, fontWeight: '900', letterSpacing: 1 }, title: { fontSize: 30, fontWeight: '900', marginTop: -8 }, sub: { fontSize: 14, lineHeight: 20 }, search: { borderWidth: 1, borderRadius: 12, minHeight: 48, paddingHorizontal: 13 }, card: { borderWidth: 1, borderRadius: 16, padding: 15, gap: 7 }, date: { fontSize: 12, fontWeight: '800' }, name: { fontSize: 18, fontWeight: '900' }, row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 4 }, price: { fontWeight: '800' }, error: { color: '#F87171', lineHeight: 20 } });
