import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '@/constants/theme';
import { apiGet, apiPatch, apiPost, imageUri, type ApiList, type Location } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

type Photo = { url: string; alt?: string | null };
type UploadedPhoto = { url: string; alt?: string | null };
type PickerAsset = ImagePicker.ImagePickerAsset;
const MAX_PHOTOS = 8;
const MAX_SIZE = 5 * 1024 * 1024;

function validImage(asset: PickerAsset) {
  const extension = asset.fileName?.split('.').pop()?.toLowerCase();
  const mime = asset.mimeType?.toLowerCase();
  return ['image/jpeg', 'image/png', 'image/webp'].includes(mime || '')
    || ['jpg', 'jpeg', 'png', 'webp'].includes(extension || '');
}

export default function CompanyLocationPhotosScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user, token, ready } = useAuth();
  const colors = Colors[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const [location, setLocation] = useState<Location | null>(null);
  const [gallery, setGallery] = useState<Photo[]>([]);
  const [newCover, setNewCover] = useState<PickerAsset | null>(null);
  const [newGallery, setNewGallery] = useState<PickerAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!ready) return;
    if (!user || user.role !== 'COMPANY') { router.replace('/profile'); return; }
    let active = true;
    void apiGet<ApiList<Location>>('/company/locations', token)
      .then((result) => {
        if (!active) return;
        const found = result.items?.find((item) => String(item.id) === String(id)) ?? null;
        setLocation(found);
        setGallery(found?.photos?.slice(1) ?? []);
        if (!found) setError('Este local não foi encontrado na sua conta de empresa.');
      })
      .catch((e) => { if (active) setError(e instanceof Error ? e.message : 'Não foi possível carregar o local.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, ready, user, token, router]);

  const originalCover = location?.photos?.[0] ?? null;
  const totalPhotos = gallery.length + newGallery.length + (newCover || originalCover ? 1 : 0);
  const coverSource = newCover?.uri ?? imageUri(originalCover?.url) ?? null;
  const pickerOptions = useMemo(() => ({ mediaTypes: ['images'] as ImagePicker.MediaType[], quality: 0.85, allowsEditing: false }), []);

  const chooseCover = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ ...pickerOptions, allowsMultipleSelection: false });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      if (!validImage(asset)) { Alert.alert('Formato não aceito', 'Escolha uma imagem JPG, PNG ou WebP.'); return; }
      if (asset.fileSize && asset.fileSize > MAX_SIZE) { Alert.alert('Imagem muito grande', 'Escolha uma imagem de até 5 MB.'); return; }
      setNewCover(asset);
    } catch (e) { Alert.alert('Não foi possível abrir as fotos', e instanceof Error ? e.message : 'Tente novamente.'); }
  };

  const chooseGallery = async () => {
    const remaining = MAX_PHOTOS - gallery.length - newGallery.length - (newCover || originalCover ? 1 : 0);
    if (remaining <= 0) { Alert.alert('Limite de fotos', 'O local pode ter até 8 fotos, incluindo a miniatura.'); return; }
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        ...pickerOptions,
        allowsMultipleSelection: true,
        selectionLimit: remaining,
      });
      if (result.canceled || !result.assets?.length) return;
      const accepted: PickerAsset[] = [];
      let rejected = 0;
      for (const asset of result.assets) {
        if (!validImage(asset) || (asset.fileSize && asset.fileSize > MAX_SIZE)) { rejected += 1; continue; }
        if (accepted.length < remaining) accepted.push(asset);
      }
      setNewGallery((current) => [...current, ...accepted]);
      if (rejected) Alert.alert('Algumas fotos não foram incluídas', 'Use imagens JPG, PNG ou WebP com até 5 MB cada.');
    } catch (e) { Alert.alert('Não foi possível abrir as fotos', e instanceof Error ? e.message : 'Tente novamente.'); }
  };

  const savePhotos = async () => {
    if (!location || !token || saving) return;
    setSaving(true);
    setError('');
    try {
      const selected = [...(newCover ? [newCover] : []), ...newGallery];
      let uploaded: UploadedPhoto[] = [];
      if (selected.length) {
        const form = new FormData();
        selected.forEach((asset, index) => {
          const fileName = asset.fileName || ('adrenaline-' + Date.now() + '-' + index + (asset.mimeType === 'image/png' ? '.png' : asset.mimeType === 'image/webp' ? '.webp' : '.jpg'));
          const fileType = asset.mimeType || (fileName.toLowerCase().endsWith('.png') ? 'image/png' : fileName.toLowerCase().endsWith('.webp') ? 'image/webp' : 'image/jpeg');
          form.append('photos', { uri: asset.uri, name: fileName, type: fileType } as unknown as Blob);
        });
        const response = await apiPost<{ items: UploadedPhoto[] }>('/company/locations/photos', form, token);
        uploaded = response.items ?? [];
      }

      let nextCover = newCover ? uploaded[0] : originalCover;
      const incomingGallery = newGallery.length ? uploaded.slice(newCover ? 1 : 0) : [];
      const nextGallery = [...gallery, ...incomingGallery];
      if (!nextCover && nextGallery.length) nextCover = nextGallery.shift() ?? null;
      const photos = [nextCover, ...nextGallery].filter((photo): photo is Photo => Boolean(photo));
      await apiPatch('/company/locations/' + location.id, { photos }, token);
      Alert.alert('Fotos atualizadas', 'A primeira imagem salva é a miniatura que aparece nos cartões públicos do local.');
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível salvar as fotos.');
    } finally { setSaving(false); }
  };

  if (loading) return <SafeAreaView style={[styles.center, { backgroundColor: colors.background }]}><ActivityIndicator color={colors.accent} accessibilityLabel="Carregando fotos do local" /></SafeAreaView>;

  return <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.background }]}><ScrollView contentContainerStyle={styles.content}>
    <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.back}><Text style={{ color: colors.accent, fontWeight: '800' }}>‹ Meus locais</Text></Pressable>
    <Text style={[styles.kicker, { color: colors.accent }]}>FOTOS DO LOCAL</Text>
    <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{location?.name ?? 'Local'}</Text>
    <Text style={[styles.subtitle, { color: colors.textSecondary }]}>A imagem de capa aparece como miniatura nos resultados e no cartão público.</Text>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    <View style={[styles.panel, { backgroundColor: colors.backgroundElement, borderColor: colors.line }]}>
      <Text style={[styles.panelTitle, { color: colors.text }]}>Miniatura / foto de capa</Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Escolha uma foto principal. Ela fica separada da galeria e aparece primeiro para o público.</Text>
      {coverSource ? <Image source={{ uri: coverSource }} contentFit="cover" accessibilityLabel="Prévia da miniatura do local" style={styles.coverPreview} /> : <View style={[styles.coverPreview, styles.placeholder, { backgroundColor: colors.background }]}><Text style={{ color: colors.textSecondary }}>Nenhuma miniatura escolhida</Text></View>}
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" onPress={() => void chooseCover()} disabled={saving} style={[styles.secondaryButton, { borderColor: colors.line }]}><Text style={{ color: colors.text, fontWeight: '800' }}>{newCover ? 'Trocar miniatura' : 'Escolher miniatura'}</Text></Pressable>
        {newCover ? <Pressable accessibilityRole="button" onPress={() => setNewCover(null)} style={styles.removeButton}><Text style={{ color: '#F87171', fontWeight: '800' }}>Desfazer troca</Text></Pressable> : null}
      </View>
    </View>

    <View style={[styles.panel, { backgroundColor: colors.backgroundElement, borderColor: colors.line }]}>
      <View style={styles.galleryHeader}><Text style={[styles.panelTitle, { color: colors.text }]}>Galeria ({totalPhotos}/8)</Text><Pressable accessibilityRole="button" disabled={saving || totalPhotos >= MAX_PHOTOS} onPress={() => void chooseGallery()} style={[styles.secondaryButton, { borderColor: colors.line }]}><Text style={{ color: colors.accent, fontWeight: '800' }}>+ Adicionar fotos</Text></Pressable></View>
      <View style={styles.grid}>
        {gallery.map((photo, index) => <View key={photo.url} style={[styles.photoTile, { borderColor: colors.line }]}><Image source={{ uri: imageUri(photo.url) ?? undefined }} contentFit="cover" accessibilityLabel={photo.alt || 'Foto da galeria'} style={styles.photo} /><Pressable accessibilityRole="button" accessibilityLabel={'Remover foto da galeria ' + (index + 1)} onPress={() => setGallery((items) => items.filter((_, itemIndex) => itemIndex !== index))} style={styles.removeOverlay}><Text style={styles.removeText}>Remover</Text></Pressable></View>)}
        {newGallery.map((asset, index) => <View key={asset.assetId || asset.uri} style={[styles.photoTile, { borderColor: colors.line }]}><Image source={{ uri: asset.uri }} contentFit="cover" accessibilityLabel={asset.fileName || 'Nova foto selecionada'} style={styles.photo} /><Pressable accessibilityRole="button" accessibilityLabel={'Remover nova foto ' + (index + 1)} onPress={() => setNewGallery((items) => items.filter((_, itemIndex) => itemIndex !== index))} style={styles.removeOverlay}><Text style={styles.removeText}>Remover</Text></Pressable></View>)}
      </View>
      {!gallery.length && !newGallery.length ? <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Ainda não há outras fotos.</Text> : null}
    </View>
    <Text style={[styles.hint, { color: colors.textSecondary }]}>Imagens JPG, PNG ou WebP; até 5 MB cada. O local aceita até 8 imagens no total.</Text>
    <Pressable accessibilityRole="button" accessibilityLabel="Salvar fotos do local" disabled={saving || !location} onPress={() => void savePhotos()} style={[styles.saveButton, (saving || !location) && styles.disabled]}>{saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>Salvar fotos</Text>}</Pressable>
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1 }, center: { flex: 1, alignItems: 'center', justifyContent: 'center' }, content: { padding: 18, paddingBottom: 40, gap: 13 },
  back: { paddingVertical: 7, alignSelf: 'flex-start' }, kicker: { fontSize: 10, fontWeight: '900', letterSpacing: 1.2 }, title: { fontSize: 27, fontWeight: '900', marginTop: -7 }, subtitle: { fontSize: 13, lineHeight: 19 },
  panel: { borderWidth: 1, borderRadius: 15, padding: 14, gap: 10 }, panelTitle: { fontSize: 17, fontWeight: '900' }, coverPreview: { width: '100%', height: 190, borderRadius: 12 }, placeholder: { alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 9 }, secondaryButton: { minHeight: 42, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' }, removeButton: { minHeight: 42, justifyContent: 'center', paddingHorizontal: 8 },
  galleryHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 }, photoTile: { width: '47%', aspectRatio: 1.3, borderWidth: 1, borderRadius: 10, overflow: 'hidden', position: 'relative' }, photo: { width: '100%', height: '100%' },
  removeOverlay: { position: 'absolute', right: 5, bottom: 5, backgroundColor: '#11191FE8', borderRadius: 7, paddingHorizontal: 9, paddingVertical: 6 }, removeText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  hint: { fontSize: 12, lineHeight: 18 }, error: { color: '#F87171', fontSize: 13 }, saveButton: { minHeight: 50, borderRadius: 12, backgroundColor: '#FB5607', alignItems: 'center', justifyContent: 'center' }, saveText: { color: '#fff', fontSize: 15, fontWeight: '900' }, disabled: { opacity: 0.55 },
});
