import { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { API_ORIGIN } from '@/lib/api';

type LocationMapProps = {
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  textColor: string;
  borderColor: string;
  surfaceColor: string;
  accentColor: string;
};

function safeJson(value: unknown) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function LocationMap({ name, address, latitude, longitude, textColor, borderColor, surfaceColor, accentColor }: LocationMapProps) {
  const [mapError, setMapError] = useState('');
  const html = useMemo(() => {
    const place = safeJson({ name, address, latitude, longitude });
    return [
      '<!doctype html><html><head><meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">',
      '<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.css">',
      '<style>html,body,#map{height:100%;width:100%;margin:0;background:#e8edf1}.leaflet-container{font:14px sans-serif}.leaflet-popup-content{line-height:1.45}</style>',
      '</head><body><div id="map"></div>',
      '<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.js" onerror="window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(\'map-error\')"></script>',
      '<script>',
      'const place=' + place + ';',
      'if(!window.L){document.getElementById("map").innerHTML="<div style=\\"padding:20px\\">Não foi possível carregar o mapa.</div>";}',
      'else{',
      'const map=L.map("map",{zoomControl:true,attributionControl:true}).setView([place.latitude,place.longitude],15);',
      'L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"&copy; contribuidores do OpenStreetMap"}).addTo(map);',
      'const esc=(s)=>String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/\\x27/g,"&#39;");',
      'L.marker([place.latitude,place.longitude],{title:place.name,alt:place.name}).addTo(map).bindPopup("<strong>"+esc(place.name)+"</strong><br>"+esc(place.address)).openPopup();',
      'setTimeout(()=>map.invalidateSize(),250);',
      '}',
      '</script></body></html>',
    ].join('');
  }, [name, address, latitude, longitude]);

  return (
    <View style={[styles.frame, { borderColor, backgroundColor: surfaceColor }]}>
      {mapError ? (
        <View accessibilityRole="alert" style={styles.fallback}>
          <Text style={[styles.fallbackTitle, { color: textColor }]}>Mapa indisponível</Text>
          <Text style={[styles.fallbackText, { color: textColor }]}>{mapError}</Text>
        </View>
      ) : (
        <WebView
          accessibilityLabel={'Mapa interativo de ' + name}
          source={{ html, baseUrl: API_ORIGIN + '/' }}
          originWhitelist={['*']}
          javaScriptEnabled
          domStorageEnabled
          cacheEnabled
          nestedScrollEnabled
          setSupportMultipleWindows={false}
          style={styles.webView}
          startInLoadingState
          renderLoading={() => <View style={styles.loading}><ActivityIndicator color={accentColor} /></View>}
          onMessage={(event) => {
            if (event.nativeEvent.data === 'map-error') setMapError('A biblioteca de mapas não carregou. Confira sua conexão.');
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { height: 270, overflow: 'hidden', borderWidth: 1, borderRadius: 16 },
  webView: { flex: 1, backgroundColor: 'transparent' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fallback: { flex: 1, justifyContent: 'center', padding: 20, gap: 8 },
  fallbackTitle: { fontWeight: '900', fontSize: 16 },
  fallbackText: { fontSize: 13, lineHeight: 19 },
});
