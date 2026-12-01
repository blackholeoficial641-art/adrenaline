import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '@/constants/theme';
import { apiGet, imageUri } from '@/lib/api';
type EventItem = { id: number; name: string; description?: string; image_url?: string; starts_at: string; price: number; capacity: number; spots_left: number; status: string; sport: { id: number; name: string }; location: { id: number; name: string; city: string; state: string }; company: { name: string } };
function money(n: number) { return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
export default function EventDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>(); const router = useRouter(); const scheme = useColorScheme(); const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const [event, setEvent] = useState<EventItem | null>(null); const [party, setParty] = useState(1); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  useEffect(() => { let active = true; void apiGet<EventItem>('/events/' + encodeURIComponent(id)).then(d => { if (active) setEvent(d); }).catch(e => { if (active) setError(e instanceof Error ? e.message : 'Não foi possível carregar o evento.'); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [id]);
  const closed = !event || event.status !== 'SCHEDULED' || event.spots_left < 1 || new Date(event.starts_at) <= new Date();
  if (loading) return <SafeAreaView style={[styles.center, { backgroundColor: colors.background }]}><ActivityIndicator accessibilityLabel="Carregando evento" color={colors.accent} /></SafeAreaView>;
  return <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.background }]}><ScrollView contentContainerStyle={styles.content}>
    <Pressable accessibilityRole="button" onPress={() => router.back()}><Text style={{ color: colors.accent, fontWeight: '800' }}>‹ Voltar aos eventos</Text></Pressable>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {event ? <>
      {event.image_url ? <Image source={{ uri: imageUri(event.image_url) || event.image_url }} contentFit="cover" accessibilityRole="image" accessibilityLabel={'Imagem de ' + event.name} style={styles.image} /> : null}
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{event.name}</Text>
      <Text style={[styles.sub, { color: colors.textSecondary }]}>{new Date(event.starts_at).toLocaleString('pt-BR')} · {event.location.name}, {event.location.city}/{event.location.state}</Text>
      <Text style={[styles.body, { color: colors.text }]}>{event.description || 'Mais informações em breve.'}</Text>
      <View style={[styles.panel, { backgroundColor: colors.backgroundElement, borderColor: colors.line }]}>
        <Text style={[styles.price, { color: colors.text }]}>{money(event.price)} por ingresso</Text>
        <Text style={[styles.sub, { color: colors.textSecondary }]}>{closed ? 'Vendas encerradas ou sem vagas.' : event.spots_left + ' vagas disponíveis'} · Taxa de 1% incluída no repasse do organizador.</Text>
        <Text style={[styles.label, { color: colors.text }]}>Ingressos</Text>
        <View style={styles.qty}><Pressable accessibilityRole="button" accessibilityLabel="Remover um ingresso" disabled={party <= 1} onPress={() => setParty(x => Math.max(1, x - 1))} style={[styles.counter, { borderColor: colors.line }]}><Text style={{ color: colors.text }}>−</Text></Pressable><Text accessibilityLiveRegion="polite" style={[styles.price, { color: colors.text }]}>{party}</Text><Pressable accessibilityRole="button" accessibilityLabel="Adicionar um ingresso" disabled={closed || party >= event.spots_left} onPress={() => setParty(x => Math.min(event.spots_left, x + 1))} style={[styles.counter, { borderColor: colors.line }]}><Text style={{ color: colors.text }}>+</Text></Pressable></View>
        <View style={styles.total}><Text style={{ color: colors.textSecondary }}>Total</Text><Text style={[styles.price, { color: colors.text }]}>{money(event.price * party)}</Text></View>
        <Pressable accessibilityRole="button" disabled={closed} onPress={() => router.push({ pathname: '/checkout', params: { type: 'event', eventId: String(event.id), party: String(party) } })} style={[styles.cta, closed && styles.disabled]}><Text style={styles.ctaText}>Comprar ingressos</Text></Pressable>
      </View>
    </> : null}
  </ScrollView></SafeAreaView>;
}
const styles = StyleSheet.create({ safe: { flex: 1 }, center: { flex: 1, alignItems: 'center', justifyContent: 'center' }, content: { padding: 18, paddingBottom: 40, gap: 14 }, image: { width: '100%', height: 220, borderRadius: 16 }, title: { fontSize: 28, fontWeight: '900' }, sub: { fontSize: 14, lineHeight: 20 }, body: { fontSize: 15, lineHeight: 23, marginTop: 6 }, panel: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 12 }, price: { fontSize: 17, fontWeight: '900' }, label: { fontWeight: '800' }, qty: { flexDirection: 'row', gap: 14, alignItems: 'center' }, counter: { width: 40, height: 40, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }, total: { borderTopWidth: 1, borderColor: '#344550', paddingTop: 12, flexDirection: 'row', justifyContent: 'space-between' }, cta: { backgroundColor: '#FB5607', minHeight: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }, ctaText: { color: '#FFFFFF', fontWeight: '900' }, disabled: { opacity: 0.5 }, error: { color: '#F87171' } });
