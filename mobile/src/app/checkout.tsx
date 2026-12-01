import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '@/constants/theme';
import { apiGet, apiPost, type ApiList, type Location, type Reservation } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

type EventItem = { id: number; name: string; starts_at: string; price: number; spots_left: number; location: { id: number; name: string; city: string; state: string } };
type Product = { id: number; name: string; price: number; image_url?: string; stock: number };
type CartItem = { product_id: number; quantity: number };
type StoreOrder = { code: string; total_price: number; payment_method: string; status: string; items: Array<{ name: string; quantity: number }> };
const methods = [
  { key: 'PIX', label: 'Pix', detail: 'Pagamento instantâneo' },
  { key: 'BOLETO', label: 'Boleto bancário', detail: 'Pagamento por boleto' },
  { key: 'VISA', label: 'Visa', detail: 'Cartão de crédito' },
  { key: 'MASTERCARD', label: 'Mastercard', detail: 'Cartão de crédito' },
] as const;
function money(value: number) { return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
export default function CheckoutScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ type?: string; locationId?: string; eventId?: string; date?: string; time?: string; party?: string; items?: string }>();
  const { user, token } = useAuth(); const scheme = useColorScheme(); const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const type = params.type || 'location';
  const [location, setLocation] = useState<Location | null>(null); const [event, setEvent] = useState<EventItem | null>(null); const [products, setProducts] = useState<Product[]>([]);
  const [method, setMethod] = useState<(typeof methods)[number]['key']>('PIX');
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [reservation, setReservation] = useState<Reservation | null>(null); const [order, setOrder] = useState<StoreOrder | null>(null);
  const party = Math.max(1, Number(params.party) || 1);
  const cart: CartItem[] = useMemo(() => { try { return JSON.parse(params.items || '[]') as CartItem[]; } catch { return []; } }, [params.items]);
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        if (type === 'event' && params.eventId) { const result = await apiGet<EventItem>('/events/' + encodeURIComponent(params.eventId)); if (active) setEvent(result); }
        else if (type === 'product') {
          const response = await apiGet<ApiList<Product>>('/marketplace/products');
          if (active) setProducts((response.items ?? []).filter(p => cart.some(i => i.product_id === p.id)));
        } else if (params.locationId) { const response = await apiGet<Location>('/locations/' + encodeURIComponent(params.locationId)); if (active) setLocation(response); }
      } catch (e) { if (active) setError(e instanceof Error ? e.message : 'Não foi possível carregar o pedido.'); }
      finally { if (active) setLoading(false); }
    };
    void load(); return () => { active = false; };
  }, [type, params.eventId, params.locationId, cart]);
  const productTotal = products.reduce((sum, p) => sum + p.price * (cart.find(i => i.product_id === p.id)?.quantity ?? 0), 0);
  const total = type === 'event' ? (event?.price ?? 0) * party : type === 'product' ? productTotal : (location?.avg_price ?? 0) * party;
  const methodForApi = method === 'VISA' || method === 'MASTERCARD' ? 'CARD' : method;
  const nextPath = type === 'product'
    ? '/checkout?type=product&items=' + encodeURIComponent(params.items || '[]')
    : type === 'event'
      ? '/checkout?type=event&eventId=' + encodeURIComponent(params.eventId || '') + '&party=' + party
      : '/checkout?locationId=' + encodeURIComponent(params.locationId || '') + '&date=' + encodeURIComponent(params.date || '') + '&time=' + encodeURIComponent(params.time || '') + '&party=' + party;
  const finish = async () => {
    if (!user || !token) { router.push({ pathname: '/profile', params: { next: nextPath } }); return; }
    setError('');
    if (type === 'product' && !cart.length) { setError('Sua sacola está vazia.'); return; }
    if (type === 'event' && !event) { setError('Evento indisponível. Volte à agenda e tente novamente.'); return; }
    if (type !== 'product' && type !== 'event' && (!params.date || !params.time)) { setError('Volte ao local e escolha data e horário.'); return; }
    setBusy(true);
    try {
      if (type === 'product') {
        const result = await apiPost<StoreOrder>('/marketplace/orders', { payment_method: methodForApi, items: cart }, token); setOrder(result);
      } else {
        const payload = type === 'event'
          ? { event_id: Number(params.eventId), party_size: party, payment_method: methodForApi }
          : { location_id: Number(params.locationId), date: params.date, time: params.time, party_size: party, payment_method: methodForApi };
        const result = await apiPost<Reservation>('/reservations', payload, token); setReservation(result);
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível concluir o pedido. Confira as vagas e tente novamente.'); }
    finally { setBusy(false); }
  };
  const completed = Boolean(order || reservation);
  const goDestination = type === 'product' ? '/shop' : type === 'event' ? '/events' : '/(tabs)/profile';
  return <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.background }]}><ScrollView contentContainerStyle={styles.content}>
    <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.back}><Text style={{ color: colors.accent, fontWeight: '800' }}>‹ Voltar</Text></Pressable>
    <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{completed ? 'Pedido confirmado' : 'Pagamento'}</Text>
    {loading ? <ActivityIndicator color={colors.accent} accessibilityLabel="Carregando pedido" /> : null}
    {completed ? <View accessible accessibilityRole="alert" style={[styles.panel, { backgroundColor: colors.backgroundElement, borderColor: colors.line }]}>
      <Text style={[styles.success, { color: colors.accent }]}>{reservation ? 'Reserva confirmada' : 'Compra confirmada'}</Text>
      <Text style={[styles.body, { color: colors.text }]}>Código: {reservation?.code ?? order?.code}</Text>
      {reservation ? <Text style={[styles.muted, { color: colors.textSecondary }]}>{event?.name ?? location?.name} · {params.date || (event ? new Date(event.starts_at).toLocaleDateString('pt-BR') : '')} {params.time ? 'às ' + params.time : ''} · {party} pessoa(s)</Text> : null}
      {order?.items?.map(item => <Text key={item.name} style={[styles.muted, { color: colors.textSecondary }]}>{item.quantity} × {item.name}</Text>)}
      <Text style={[styles.total, { color: colors.text }]}>{money(reservation?.total_price ?? order?.total_price ?? total)}</Text>
      <Pressable accessibilityRole="button" onPress={() => router.replace(goDestination as '/shop' | '/events' | '/(tabs)/profile')} style={styles.primary}><Text style={styles.primaryText}>{reservation ? 'Ver minhas reservas' : 'Continuar comprando'}</Text></Pressable>
    </View> : <>
      {error && loading === false && !location && !event && !products.length ? <Text accessibilityRole="alert" style={styles.error}>{error || 'Pedido não encontrado.'}</Text> : null}
      <View style={[styles.panel, { backgroundColor: colors.backgroundElement, borderColor: colors.line }]}>
        <Text style={[styles.section, { color: colors.text }]}>Resumo do pedido</Text>
        {type === 'product' ? products.map(p => <View key={p.id} style={styles.line}><Text style={[styles.body, { color: colors.text }]}>{cart.find(i => i.product_id === p.id)?.quantity} × {p.name}</Text><Text style={[styles.body, { color: colors.text }]}>{money(p.price * (cart.find(i => i.product_id === p.id)?.quantity ?? 0))}</Text></View>) : null}
        {type === 'event' && event ? <><Text style={[styles.body, { color: colors.text }]}>{event.name}</Text><Text style={[styles.muted, { color: colors.textSecondary }]}>{event.location.name} · {event.location.city}/{event.location.state}</Text><Text style={[styles.muted, { color: colors.textSecondary }]}>{new Date(event.starts_at).toLocaleString('pt-BR')} · {party} ingresso(s)</Text><Text style={[styles.muted, { color: colors.textSecondary }]}>Taxa de 1% sobre ingressos: descontada do repasse do organizador.</Text></> : null}
        {type !== 'product' && type !== 'event' && location ? <><Text style={[styles.body, { color: colors.text }]}>{location.name}</Text><Text style={[styles.muted, { color: colors.textSecondary }]}>{location.city}/{location.state} · {params.date} às {params.time} · {party} pessoa(s)</Text></> : null}
        <View style={styles.totalRow}><Text style={[styles.section, { color: colors.text }]}>Total</Text><Text style={[styles.total, { color: colors.text }]}>{money(total)}</Text></View>
      </View>
      <View style={[styles.panel, { backgroundColor: colors.backgroundElement, borderColor: colors.line }]}>
        <Text style={[styles.section, { color: colors.text }]}>Forma de pagamento</Text>
        {methods.map(item => { const selected = method === item.key; return <Pressable key={item.key} accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={() => setMethod(item.key)} style={[styles.method, { borderColor: selected ? colors.accent : colors.line, backgroundColor: selected ? colors.backgroundSelected : colors.background }]}><View style={[styles.radio, { borderColor: selected ? colors.accent : colors.textSecondary, backgroundColor: selected ? colors.accent : 'transparent' }]} /><View style={{ flex: 1 }}><Text style={[styles.body, { color: colors.text, fontWeight: '800' }]}>{item.label}</Text><Text style={[styles.muted, { color: colors.textSecondary }]}>{item.detail}</Text></View></Pressable>; })}
      </View>
      <Text style={[styles.muted, { color: colors.textSecondary }]}>Pagamento de demonstração. Não informe dados de cartão reais.</Text>
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <Pressable accessibilityRole="button" disabled={busy || loading || (!products.length && type === 'product') || (!event && type === 'event') || (!location && type !== 'event' && type !== 'product')} onPress={() => void finish()} style={[styles.primary, (busy || loading) && styles.disabled]}><Text style={styles.primaryText}>{busy ? 'Processando…' : !user ? 'Entrar para comprar' : 'Comprar'}</Text></Pressable>
    </>}
  </ScrollView></SafeAreaView>;
}
const styles = StyleSheet.create({ safe: { flex: 1 }, content: { padding: 20, paddingBottom: 40, gap: 14 }, back: { paddingVertical: 6, alignSelf: 'flex-start' }, title: { fontSize: 29, fontWeight: '900' }, panel: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 11 }, section: { fontSize: 18, fontWeight: '900' }, body: { fontSize: 15, lineHeight: 22 }, muted: { fontSize: 13, lineHeight: 19 }, line: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 }, totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderColor: '#344550', paddingTop: 12, marginTop: 5 }, total: { fontSize: 20, fontWeight: '900' }, method: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, borderWidth: 1, borderRadius: 12 }, radio: { width: 19, height: 19, borderRadius: 10, borderWidth: 2 }, primary: { minHeight: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#FB5607', marginTop: 3 }, primaryText: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' }, success: { fontSize: 19, fontWeight: '900' }, error: { color: '#F87171', fontSize: 14, lineHeight: 20 }, disabled: { opacity: 0.65 } });
