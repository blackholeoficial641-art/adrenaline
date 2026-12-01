import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '@/constants/theme';
import { apiGet, apiPost, type ApiList, type Sport } from '@/lib/api';
type Option = { value: string | number; label: string };
type Question = { id: string; text: string; options: Option[] };
type Match = { match: number; reasons: string[]; sport: Sport };
export default function QuizScreen() {
  const scheme = useColorScheme(); const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const [questions, setQuestions] = useState<Question[]>([]); const [answers, setAnswers] = useState<Record<string, string | number>>({}); const [step, setStep] = useState(0); const [results, setResults] = useState<Match[] | null>(null); const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  useEffect(() => { let active = true; void apiGet<ApiList<Question>>('/quiz/questions').then(d => { if (active) setQuestions(d.items ?? []); }).catch(e => { if (active) setError(e instanceof Error ? e.message : 'O quiz está indisponível.'); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, []);
  const select = async (option: Option) => {
    const next = { ...answers, [questions[step].id]: option.value }; setAnswers(next); setError('');
    if (step < questions.length - 1) { setStep(step + 1); return; }
    setBusy(true);
    try { const response = await apiPost<ApiList<Match>>('/quiz/recommend', { answers: next }); setResults(response.items ?? []); }
    catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível calcular as recomendações.'); }
    finally { setBusy(false); }
  };
  return <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.background }]}><ScrollView contentContainerStyle={styles.content}>
    <Text style={[styles.brand, { color: colors.text }]}>ADRENALINE<Text style={{ color: colors.accent }}>.</Text></Text>
    <Text style={[styles.kicker, { color: colors.accent }]}>DESCUBRA SEU PRÓXIMO ESPORTE</Text>
    <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{results ? 'Suas recomendações' : 'Quiz de esportes'}</Text>
    {loading || busy ? <ActivityIndicator accessibilityLabel={busy ? 'Calculando recomendações' : 'Carregando perguntas'} color={colors.accent} /> : null}
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {!results && !loading && questions[step] ? <View style={[styles.card, { backgroundColor: colors.backgroundElement, borderColor: colors.line }]}>
      <Text style={[styles.sub, { color: colors.textSecondary }]}>Pergunta {step + 1} de {questions.length}</Text>
      <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: questions.length, now: step + 1 }} style={[styles.progressTrack, { backgroundColor: colors.backgroundSelected }]}><View style={[styles.progress, { backgroundColor: colors.accent, width: (((step + 1) / questions.length * 100) + '%') as any }]} /></View>
      <Text accessibilityRole="header" style={[styles.question, { color: colors.text }]}>{questions[step].text}</Text>
      {questions[step].options.map(option => <Pressable key={String(option.value)} accessibilityRole="button" onPress={() => void select(option)} style={[styles.option, { borderColor: colors.line, backgroundColor: colors.background }]}><Text style={[styles.optionText, { color: colors.text }]}>{option.label}</Text></Pressable>)}
      {step > 0 ? <Pressable accessibilityRole="button" onPress={() => setStep(s => s - 1)} style={styles.back}><Text style={{ color: colors.accent, fontWeight: '800' }}>‹ Voltar</Text></Pressable> : null}
    </View> : null}
    {results?.map((item, index) => <View key={item.sport.id} style={[styles.result, { backgroundColor: colors.backgroundElement, borderColor: colors.line }]}>
      <Text style={[styles.rank, { color: colors.accent }]}>{index + 1}º · {item.match}% de compatibilidade</Text><Text style={[styles.name, { color: colors.text }]}>{item.sport.name}</Text><Text style={[styles.sub, { color: colors.textSecondary }]}>{item.reasons.join(' • ') || 'Uma boa opção para experimentar.'}</Text>
      <Link href={{ pathname: '/explore', params: { q: item.sport.name } }} style={{ color: colors.accent, fontWeight: '900' }}>Explorar esporte ›</Link>
    </View>)}
    {results ? <Pressable accessibilityRole="button" onPress={() => { setAnswers({}); setStep(0); setResults(null); setError(''); }} style={styles.back}><Text style={{ color: colors.accent, fontWeight: '900' }}>Refazer quiz</Text></Pressable> : null}
  </ScrollView></SafeAreaView>;
}
const styles = StyleSheet.create({ safe: { flex: 1 }, content: { padding: 20, paddingBottom: 40, gap: 14 }, brand: { fontSize: 23, fontWeight: '900' }, kicker: { fontSize: 10, fontWeight: '900', letterSpacing: 1 }, title: { fontSize: 29, fontWeight: '900', marginTop: -8 }, card: { padding: 16, borderWidth: 1, borderRadius: 16, gap: 12 }, sub: { fontSize: 13, lineHeight: 19 }, progressTrack: { height: 7, borderRadius: 4, overflow: 'hidden' }, progress: { height: 7, borderRadius: 4 }, question: { fontSize: 22, fontWeight: '900', lineHeight: 29, marginVertical: 4 }, option: { minHeight: 48, paddingHorizontal: 14, justifyContent: 'center', borderWidth: 1, borderRadius: 11 }, optionText: { fontSize: 15, fontWeight: '700' }, back: { padding: 10, alignSelf: 'flex-start' }, result: { borderWidth: 1, borderRadius: 14, padding: 15, gap: 8 }, rank: { fontSize: 12, fontWeight: '900' }, name: { fontSize: 18, fontWeight: '900' }, error: { color: '#F87171' } });

