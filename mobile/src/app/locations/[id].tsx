import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '@/constants/theme';
import { apiGet, imageUri, type ApiList, type AvailabilitySlot, type Location } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
function dateKey(date: Date) { return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-'); }
type Review = { id: number; rating: number; comment?: string | null; created_at: string; user: { name: string } };
function money(value?: number | null) { return typeof value === 'number' ? value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : 'Consulte valores'; }
export default function LocationDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter(); const { user } = useAuth();
  const scheme = useColorScheme(); const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const dates = useMemo(() => Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i); return d; }), []);
  const [location, setLocation] = useState<Location | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [selectedDate, setSelectedDate] = useState(dateKey(dates[0]));
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [selectedTime, setSelectedTime] = useState('');
  const [partySize, setPartySize] = useState(1);
  const [loading, setLoading] = useState(true); const [slotsLoading, setSlotsLoading] = useState(false); const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    void (async () => { try {
      const result = await apiGet<{ location?: Location } & Location>('/locations/' + encodeURIComponent(id));
      if (active) setLocation(result.location ?? result);
    } catch (e) { if (active) setError(e instanceof Error ? e.message : 'Não foi possível abrir este local.'); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [id]);
  useEffect(() => {
    let active = true;
    void apiGet<ApiList<Review>>('/locations/' + encodeURIComponent(id) + '/reviews?per_page=5')
      .then((data) => { if (active) setReviews(data.items ?? []); })
      .catch(() => { if (active) setReviews([]); });
    return () => { active = false; };
  }, [id]);

  const loadSlots = useCallback(async (date: string) => {
    setSlotsLoading(true); setSelectedTime(''); setError('');
    try { const result = await apiGet<{ slots: AvailabilitySlot[] }>('/locations/' + encodeURIComponent(id) + '/availability?date=' + encodeURIComponent(date)); setSlots(result.slots ?? []); }
    catch (e) { setSlots([]); setError(e instanceof Error ? e.message : 'Não foi possível carregar os horários.'); }
    finally { setSlotsLoading(false); }
  }, [id]);
  useEffect(() => { void loadSlots(selectedDate); }, [selectedDate, loadSlots]);
  const chosenSlot = slots.find((slot) => slot.time === selectedTime);
  const continueToCheckout = () => {
    if (!user) { router.push({ pathname: '/profile', params: { next: '/locations/' + id } }); return; }
    if (!selectedTime) { setError('Escolha um horário disponível para continuar.'); return; }
    router.push({ pathname: '/checkout', params: { locationId: String(id), date: selectedDate, time: selectedTime, party: String(partySize) } });
  };
  if (loading) return <SafeAreaView style={[styles.center, { backgroundColor: colors.background }]}><ActivityIndicator color={colors.accent} accessibilityLabel="Carregando local" /></SafeAreaView>;
  return <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.background }]}><ScrollView contentContainerStyle={styles.content}>
    <Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={() => router.back()} style={styles.back}><Text style={{ color: colors.accent, fontWeight: '800' }}>‹ Voltar</Text></Pressable>
    {error && !location ? <Text accessibilityRole="alert" style={{ color: '#F87171' }}>{error}</Text> : null}
    {location ? <>
      {location.photos?.[0]?.url ? <Image source={{ uri: imageUri(location.photos[0].url) ?? undefined }} contentFit="cover" accessibilityRole="image" accessibilityLabel={location.photos[0].alt || 'Foto de ' + location.name} style={styles.heroImage} /> : null}
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{location.name}</Text>
      <Text style={[styles.subTitle, { color: colors.textSecondary }]}>{location.city}/{location.state} · {location.sports?.map(s => s.name).join(' • ')}</Text>
      <Text accessibilityLabel={location.rating ? 'Avaliação ' + location.rating + ' de 5, ' + (location.reviews_count || 0) + ' opiniões' : 'Sem avaliações'} style={[styles.note, { color: colors.textSecondary }]}>{location.rating ? '★ ' + location.rating + ' · ' + (location.reviews_count || 0) + ' avaliações' : 'Ainda sem avaliações'}</Text>
      {location.description ? <Text style={[styles.description, { color: colors.text }]}>{location.description}</Text> : null}
      {location.accessibility_notes ? <Text style={[styles.note, { color: colors.textSecondary }]}>Acessibilidade: {location.accessibility_notes}</Text> : null}
      {location.safety_notes ? <Text style={[styles.note, { color: colors.textSecondary }]}>Orientações: {location.safety_notes}</Text> : null}
      {reviews.length ? <View style={[styles.reviewPanel, { backgroundColor: colors.backgroundElement, borderColor: colors.line }]}><Text style={[styles.reviewHeading, { color: colors.text }]}>Avaliações</Text>{reviews.map(review => <View key={review.id} style={[styles.reviewItem, { borderColor: colors.line }]}><Text style={{ color: colors.accent, fontWeight: '900' }}>{'★'.repeat(review.rating)}{'☆'.repeat(5-review.rating)}</Text><Text style={[styles.note, { color: colors.text }]}>{review.comment || 'Sem comentário.'}</Text><Text style={[styles.note, { color: colors.textSecondary }]}>{review.user.name} · {new Date(review.created_at).toLocaleDateString('pt-BR')}</Text></View>)}</View> : null}
      <View style={[styles.booking, { backgroundColor: colors.backgroundElement, borderColor: colors.line }]}>
        <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.text }]}>Reservar</Text>
        <Text style={[styles.label, { color: colors.text }]}>Data</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dateRow}>
          {dates.map((date) => { const key = dateKey(date); const active = key === selectedDate; return <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: active }} accessibilityLabel={date.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })} onPress={() => setSelectedDate(key)} style={[styles.dateButton, { borderColor: active ? colors.accent : colors.line, backgroundColor: active ? colors.accent : colors.backgroundElement }]}><Text style={{ color: active ? '#FFFFFF' : colors.text, fontWeight: '800' }}>{date.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')}</Text><Text style={{ color: active ? '#FFFFFF' : colors.text }}>{date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</Text></Pressable>; })}
        </ScrollView>
        <Text style={[styles.label, { color: colors.text }]}>Horários</Text>
        {slotsLoading ? <ActivityIndicator color={colors.accent} accessibilityLabel="Carregando horários" /> : <View style={styles.slotGrid}>
          {slots.map((slot) => { const active = selectedTime === slot.time; const unavailable = slot.available <= 0; return <Pressable key={slot.time} disabled={unavailable} accessibilityRole="button" accessibilityState={{ selected: active, disabled: unavailable }} accessibilityLabel={slot.time + ', ' + (unavailable ? 'esgotado' : slot.available + ' vagas disponíveis')} onPress={() => { setSelectedTime(slot.time); setPartySize(1); setError(''); }} style={[styles.slot, { borderColor: active ? colors.accent : colors.line, backgroundColor: active ? colors.accent : colors.backgroundElement, opacity: unavailable ? 0.45 : 1 }]}><Text style={{ color: active ? '#FFFFFF' : colors.text, fontWeight: '800' }}>{slot.time}</Text><Text style={{ color: active ? '#FFFFFF' : colors.textSecondary, fontSize: 11 }}>{unavailable ? 'Esgotado' : slot.available + ' vagas'}</Text></Pressable>; })}
          {!slots.length && !slotsLoading ? <Text style={{ color: colors.textSecondary }}>Não há horários para esta data.</Text> : null}
        </View>}
        <Text style={[styles.label, { color: colors.text }]}>Pessoas</Text>
        <View style={styles.peopleRow}><Pressable accessibilityRole="button" accessibilityLabel="Diminuir quantidade de pessoas" disabled={partySize <= 1} onPress={() => setPartySize(n => Math.max(1, n - 1))} style={[styles.counter, { borderColor: colors.line }]}><Text style={{ color: colors.text }}>−</Text></Pressable><Text accessibilityLiveRegion="polite" style={{ color: colors.text, fontWeight: '800' }}>{partySize}</Text><Pressable accessibilityRole="button" accessibilityLabel="Aumentar quantidade de pessoas" disabled={!chosenSlot || partySize >= chosenSlot.available} onPress={() => setPartySize(n => Math.min(chosenSlot?.available ?? 1, n + 1))} style={[styles.counter, { borderColor: colors.line }]}><Text style={{ color: colors.text }}>+</Text></Pressable></View>
        <View style={styles.totalRow}><Text style={{ color: colors.textSecondary }}>A partir de</Text><Text style={[styles.price, { color: colors.text }]}>{money((location.avg_price ?? 0) * partySize)}</Text></View>
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        <Pressable accessibilityRole="button" accessibilityLabel="Continuar para pagamento" disabled={!selectedTime || !chosenSlot} onPress={continueToCheckout} style={[styles.cta, (!selectedTime || !chosenSlot) && styles.disabled]}><Text style={styles.ctaText}>{user ? 'Comprar' : 'Entrar para reservar'}</Text></Pressable>
      </View>
    </> : null}
  </ScrollView></SafeAreaView>;
}
const styles = StyleSheet.create({
  safe: { flex: 1 }, center: { flex: 1, alignItems: 'center', justifyContent: 'center' }, content: { padding: 18, paddingBottom: 40, gap: 13 }, back: { paddingVertical: 8, alignSelf: 'flex-start' },
  heroImage: { width: '100%', height: 220, borderRadius: 16 }, title: { fontSize: 28, fontWeight: '900' }, subTitle: { fontSize: 14 }, description: { fontSize: 15, lineHeight: 23, marginTop: 8 }, note: { fontSize: 13, lineHeight: 19 },
  reviewPanel: { borderWidth: 1, borderRadius: 16, padding: 15, gap: 10 }, reviewHeading: { fontSize: 18, fontWeight: '900' }, reviewItem: { borderTopWidth: 1, paddingTop: 9, gap: 4 },
  booking: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 12, marginTop: 10 }, sectionTitle: { fontSize: 22, fontWeight: '900' }, label: { fontSize: 14, fontWeight: '800', marginTop: 4 }, dateRow: { gap: 8 }, dateButton: { minWidth: 68, alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: 12, padding: 10 },
  slotGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, slot: { minWidth: '30%', flexGrow: 1, alignItems: 'center', gap: 3, paddingVertical: 12, borderWidth: 1, borderRadius: 12 }, peopleRow: { flexDirection: 'row', alignItems: 'center', gap: 18 }, counter: { width: 40, height: 40, borderWidth: 1, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }, price: { fontSize: 18, fontWeight: '900' }, cta: { minHeight: 50, backgroundColor: '#FB5607', borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 5 }, ctaText: { color: '#FFFFFF', fontWeight: '900', fontSize: 15 }, disabled: { opacity: 0.5 }, error: { color: '#F87171', fontSize: 13 },
});

