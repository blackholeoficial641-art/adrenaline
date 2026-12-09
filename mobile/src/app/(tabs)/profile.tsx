import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useColorScheme } from 'react-native';
import { Href, useLocalSearchParams, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '@/constants/theme';
import { API_BASE, apiGet, apiPatch, apiPost, type ApiList } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

type ReservationItem = {
  id: number; code: string; status: string; starts_at: string; party_size: number;
  total_price: number; payment_method: string; payment_status?: string;
  can_cancel?: boolean; has_review?: boolean; location?: { id: number; name: string; city: string; state: string }; event?: { id: number; name: string } | null;
};
function price(value: number) { return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
function ReviewForm({ reservationId, token, onSaved }: { reservationId: number; token: string; onSaved: () => void }) {
  const [rating, setRating] = useState(5); const [comment, setComment] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const colors = Colors[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const submit = async () => { setBusy(true); setError(''); try { await apiPost('/reviews', { reservation_id: reservationId, rating, comment }, token); onSaved(); } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível enviar a avaliação.'); } finally { setBusy(false); } };
  return <View style={styles.reviewForm}><Text style={[styles.muted, { color: colors.text }]}>Como foi essa experiência?</Text><View style={styles.stars}>{[1,2,3,4,5].map(value => <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: rating === value }} accessibilityLabel={value + ' estrelas'} onPress={() => setRating(value)}><Text style={{ color: '#FFB020', fontSize: 24 }}>{rating >= value ? '★' : '☆'}</Text></Pressable>)}</View><TextInput accessibilityLabel="Comentário da avaliação" multiline value={comment} onChangeText={setComment} placeholder="Conte como foi" placeholderTextColor={colors.textSecondary} style={[styles.input, styles.commentInput, { color: colors.text, borderColor: colors.line, backgroundColor: colors.background }]} />{error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}<Pressable accessibilityRole="button" disabled={busy} onPress={() => void submit()} style={[styles.secondaryButton, { borderColor: colors.line }, busy && styles.disabled]}><Text style={{ color: colors.text, fontWeight: '800' }}>{busy ? 'Enviando…' : 'Enviar avaliação'}</Text></Pressable></View>;
}
export default function ProfileScreen() {
  const router = useRouter(); const params = useLocalSearchParams<{ next?: string }>();
  const scheme = useColorScheme(); const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const { user, token, ready, login, register, oauthLogin, logout } = useAuth();
  const [providers, setProviders] = useState<{ google: boolean; github: boolean }>({ google: false, github: false });
  const [creating, setCreating] = useState(false); const [name, setName] = useState(''); const [city, setCity] = useState('');
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [reservations, setReservations] = useState<ReservationItem[]>([]);
  useEffect(() => { void apiGet<{ providers: { google: boolean; github: boolean } }>('/auth/oauth/providers').then(r => setProviders(r.providers)).catch(() => setProviders({ google: false, github: false })); }, []);
  const cancelReservation = async (id: number) => {
    try { await apiPatch('/reservations/' + id + '/cancel', {}, token); await loadReservations(); }
    catch (e) { Alert.alert('Não foi possível cancelar', e instanceof Error ? e.message : 'Tente novamente.'); }
  };
  const loadReservations = useCallback(async () => {
    if (!token) { setReservations([]); return; }
    try { const data = await apiGet<ApiList<ReservationItem>>('/reservations', token); setReservations(data.items ?? []); }
    catch { setReservations([]); }
  }, [token]);
  useEffect(() => { void loadReservations(); }, [loadReservations]);
  const startOAuth = async (provider: 'google' | 'github') => {
    setError(''); setBusy(true);
    try {
      const redirectUri = Linking.createURL('oauth/callback', { scheme: 'adrenaline' });
      const startUrl = API_BASE + '/auth/oauth/' + provider + '?mobile_redirect_uri=' + encodeURIComponent(redirectUri);
      const result = await WebBrowser.openAuthSessionAsync(startUrl, redirectUri);
      if (result.type === 'success' && result.url) {
        const parsed = new URL(result.url);
        const code = parsed.searchParams.get('oauth_code');
        const oauthError = parsed.searchParams.get('oauth_error');
        if (code) {
          await oauthLogin(code);
          if (params.next?.startsWith('/')) router.replace(params.next as Href);
        } else if (oauthError) setError('Não foi possível entrar com ' + (provider === 'google' ? 'Google' : 'GitHub') + '. Tente novamente.');
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível abrir o login social.'); }
    finally { setBusy(false); }
  };
  const submit = async () => {
    setError('');
    if (!email.trim() || !password) { setError('Informe e-mail e senha.'); return; }
    if (creating && (!name.trim() || !city.trim())) { setError('Informe seu nome e sua cidade.'); return; }
    setBusy(true);
    try {
      if (creating) await register({ name: name.trim(), email: email.trim(), password, city: city.trim() });
      else await login(email.trim(), password);
      if (params.next?.startsWith('/')) router.replace(params.next as Href);
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível entrar. Confira seus dados.'); }
    finally { setBusy(false); }
  };
  if (!ready) return <SafeAreaView style={[styles.center, { backgroundColor: colors.background }]}><ActivityIndicator color={colors.accent} accessibilityLabel="Carregando conta" /></SafeAreaView>;
  return <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.background }]}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
    <Text style={[styles.brand, { color: colors.text }]}>ADRENALINE<Text style={{ color: colors.accent }}>.</Text></Text>
    {user ? <>
      <Text style={[styles.kicker, { color: colors.accent }]}>SUA CONTA</Text>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Olá, {user.name.split(' ')[0]}</Text>
      <Text style={[styles.muted, { color: colors.textSecondary }]}>{user.email}</Text>
      {user.role === 'COMPANY' ? <Pressable accessibilityRole="button" onPress={() => router.push('/company/locations')} style={styles.primaryButton}><Text style={styles.primaryText}>Gerenciar locais e fotos</Text></Pressable> : null}
      <View style={[styles.panel, { backgroundColor: colors.backgroundElement, borderColor: colors.line }]}>
        <Text accessibilityRole="header" style={[styles.panelTitle, { color: colors.text }]}>Minhas reservas</Text>
        <Pressable accessibilityRole="button" onPress={() => void loadReservations()} style={styles.refresh}><Text style={{ color: colors.accent, fontWeight: '800' }}>Atualizar</Text></Pressable>
        {reservations.map((r) => <View key={r.id} style={[styles.reservation, { borderColor: colors.line }]}>
          <Text style={[styles.reservationName, { color: colors.text }]}>{r.event?.name || r.location?.name || 'Reserva'} · {r.code}</Text>
          <Text style={[styles.muted, { color: colors.textSecondary }]}>{new Date(r.starts_at).toLocaleString('pt-BR')} · {r.party_size} pessoa(s)</Text>
          <Text style={[styles.reservationPrice, { color: colors.accent }]}>{price(r.total_price)} · {r.payment_method}</Text>
          {r.can_cancel ? <Pressable accessibilityRole="button" onPress={() => Alert.alert('Cancelar reserva?', 'Essa ação libera as vagas para outras pessoas.', [{ text: 'Manter', style: 'cancel' }, { text: 'Cancelar reserva', style: 'destructive', onPress: () => void cancelReservation(r.id) }])} style={styles.cancelButton}><Text style={{ color: '#F87171', fontWeight: '800' }}>Cancelar reserva</Text></Pressable> : null}
          {r.status === 'COMPLETED' && !r.has_review && token ? <ReviewForm reservationId={r.id} token={token} onSaved={() => void loadReservations()} /> : null}
        </View>)}
        {!reservations.length ? <Text style={[styles.muted, { color: colors.textSecondary }]}>Você ainda não tem reservas.</Text> : null}
      </View>
      <Pressable accessibilityRole="button" onPress={() => void logout()} style={[styles.secondaryButton, { borderColor: colors.line }]}><Text style={{ color: colors.text, fontWeight: '800' }}>Sair da conta</Text></Pressable>
    </> : <>
      <Text style={[styles.kicker, { color: colors.accent }]}>BEM-VINDO DE VOLTA</Text>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{creating ? 'Criar conta' : 'Entrar'}</Text>
      <Text style={[styles.muted, { color: colors.textSecondary }]}>Entre para reservar horários e acompanhar suas reservas.</Text>
      <View style={[styles.panel, { backgroundColor: colors.backgroundElement, borderColor: colors.line }]}>
        {creating ? <>
          <Text style={[styles.label, { color: colors.text }]}>Nome</Text>
          <TextInput accessibilityLabel="Nome" autoComplete="name" value={name} onChangeText={setName} placeholder="Seu nome" placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.text, borderColor: colors.line, backgroundColor: colors.background }]} />
          <Text style={[styles.label, { color: colors.text }]}>Cidade</Text>
          <TextInput accessibilityLabel="Cidade" value={city} onChangeText={setCity} placeholder="Sua cidade" placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.text, borderColor: colors.line, backgroundColor: colors.background }]} />
        </> : null}
        <Text style={[styles.label, { color: colors.text }]}>E-mail</Text>
        <TextInput accessibilityLabel="E-mail" autoCapitalize="none" autoComplete="email" keyboardType="email-address" value={email} onChangeText={setEmail} placeholder="voce@email.com" placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.text, borderColor: colors.line, backgroundColor: colors.background }]} />
        <Text style={[styles.label, { color: colors.text }]}>Senha</Text>
        <TextInput accessibilityLabel="Senha" autoComplete={creating ? 'new-password' : 'password'} secureTextEntry value={password} onChangeText={setPassword} placeholder={creating ? 'Pelo menos 8 caracteres' : 'Sua senha'} placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.text, borderColor: colors.line, backgroundColor: colors.background }]} />
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => void submit()} style={[styles.primaryButton, busy && styles.disabled]}><Text style={styles.primaryText}>{busy ? 'Aguarde…' : creating ? 'Criar conta' : 'Entrar'}</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={() => { setCreating(!creating); setError(''); }} style={styles.switchButton}><Text style={{ color: colors.accent, fontWeight: '800' }}>{creating ? 'Já tenho uma conta · Entrar' : 'Criar uma conta'}</Text></Pressable>
      </View>
      {(providers.google || providers.github) ? <View style={styles.oauthRow}>
        {providers.google ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => void startOAuth('google')} style={[styles.oauthButton, { borderColor: colors.line }]}><Text style={{ color: colors.text, fontWeight: '800' }}>Continuar com Google</Text></Pressable> : null}
        {providers.github ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => void startOAuth('github')} style={[styles.oauthButton, { borderColor: colors.line }]}><Text style={{ color: colors.text, fontWeight: '800' }}>Continuar com GitHub</Text></Pressable> : null}
      </View> : null}
    </>}
  </ScrollView></SafeAreaView>;
}
const styles = StyleSheet.create({
  safe: { flex: 1 }, center: { flex: 1, alignItems: 'center', justifyContent: 'center' }, content: { padding: 20, paddingBottom: 40, gap: 12 },
  brand: { fontSize: 23, fontWeight: '900', letterSpacing: 1.2 }, kicker: { fontSize: 10, fontWeight: '800', letterSpacing: 1, marginTop: 12 }, title: { fontSize: 30, fontWeight: '900' }, muted: { fontSize: 14, lineHeight: 21 },
  panel: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 11, marginTop: 8 }, panelTitle: { fontSize: 19, fontWeight: '900' },
  label: { fontSize: 13, fontWeight: '800', marginTop: 3 }, input: { minHeight: 48, borderWidth: 1, borderRadius: 11, paddingHorizontal: 13, fontSize: 15 },
  primaryButton: { minHeight: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#FB5607', marginTop: 7 }, primaryText: { color: '#FFFFFF', fontWeight: '900', fontSize: 15 },
  oauthRow: { gap: 8, marginTop: 8 }, oauthButton: { minHeight: 46, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 11 },
  switchButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center' }, error: { color: '#F87171', fontSize: 13 }, disabled: { opacity: 0.6 },
  reservation: { borderTopWidth: 1, paddingTop: 12, gap: 5 }, reservationName: { fontSize: 15, fontWeight: '800' }, reservationPrice: { fontWeight: '800' },
  reviewForm: { borderTopWidth: 1, borderColor: '#344550', paddingTop: 10, gap: 7 }, stars: { flexDirection: 'row', gap: 4 }, commentInput: { minHeight: 74, textAlignVertical: 'top', paddingTop: 10 }, cancelButton: { alignSelf: 'flex-start', paddingVertical: 6 }, refresh: { position: 'absolute', right: 16, top: 16 }, secondaryButton: { minHeight: 46, borderWidth: 1, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
});




