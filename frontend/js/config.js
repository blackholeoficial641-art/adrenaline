// Configuração do frontend. Sem segredos aqui: tudo é público no navegador.
// Para apontar para outra API, defina antes do main.js:  window.ADRENALINE_CONFIG = { API_BASE: "https://api.exemplo.com/api" }
const override = window.ADRENALINE_CONFIG || {};
const localFrontend = ["localhost", "127.0.0.1"].includes(location.hostname) && ["5173", "5500", "8080"].includes(location.port);

export const API_BASE = override.API_BASE || (localFrontend
    ? `${location.protocol}//${location.hostname}:5000/api`
    : `${location.origin}/api`);

// Mapa: Leaflet + OpenStreetMap (não exige chave). Para trocar de provedor (Mapbox, Google, MapTiler),
// informe outro tileUrl via window.ADRENALINE_CONFIG.MAP — a chave deve ficar fora do código versionado.
export const MAP = {
    tileUrl: (override.MAP && override.MAP.tileUrl) || "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: (override.MAP && override.MAP.attribution) || "&copy; contribuidores do OpenStreetMap",
    center: [-23.55, -46.63],
    zoom: 6,
};
