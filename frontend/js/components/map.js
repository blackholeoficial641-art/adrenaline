import { MAP } from "../config.js";
import { esc, money } from "../utils.js";

let leafletPromise;
export function loadLeaflet() {
    if (window.L) return Promise.resolve(window.L);
    leafletPromise ||= new Promise((resolve, reject) => {
        const css = document.createElement("link");
        css.rel = "stylesheet"; css.href = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css";
        document.head.appendChild(css);
        const js = document.createElement("script");
        js.src = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js";
        js.onload = () => resolve(window.L);
        js.onerror = () => { leafletPromise = null; reject(new Error("Falha ao carregar a biblioteca de mapas.")); };
        document.head.appendChild(js);
    });
    return leafletPromise;
}

const popupHtml = (l) => {
    const address = [l.address, [l.city, l.state].filter(Boolean).join("/")].filter(Boolean).join(" — ");
    return `<div class="popup"><h4>${esc(l.name)}</h4><div>${esc(address)}</div>
        <div>${l.rating ? "★ " + l.rating + " · " : ""}${esc(money(l.avg_price))}</div><a href="#/locais/${l.id}">Ver local →</a></div>`;
};
const hasValidCoordinates = (location) => Number.isFinite(Number(location.latitude)) && Number.isFinite(Number(location.longitude))
    && location.latitude !== null && location.latitude !== "" && location.longitude !== null && location.longitude !== ""
    && Math.abs(Number(location.latitude)) <= 90 && Math.abs(Number(location.longitude)) <= 180
    && !(Number(location.latitude) === 0 && Number(location.longitude) === 0);

/** Desenha locais num mapa Leaflet. Retorna { focus(id), destroy() }. Em caso de falha, mostra aviso acessível. */
export async function createMap(el, locations, { single = false, scroll = false } = {}) {
    try {
        const L = await loadLeaflet();
        if (!el.isConnected) return { focus() {}, destroy() {} };
        const map = L.map(el, { scrollWheelZoom: scroll }).setView(MAP.center, MAP.zoom);
        L.tileLayer(MAP.tileUrl, { attribution: MAP.attribution, maxZoom: 19 }).addTo(map);
        const markers = new Map();
        locations.forEach((l) => {
            if (!hasValidCoordinates(l)) return;
            const m = L.marker([l.latitude, l.longitude], { title: l.name, alt: l.name }).addTo(map).bindPopup(popupHtml(l));
            markers.set(l.id, m);
        });
        const pts = locations.filter(hasValidCoordinates).map((l) => [Number(l.latitude), Number(l.longitude)]);
        if (single && pts.length === 1) map.setView(pts[0], 14);
        else if (pts.length) map.fitBounds(pts, { padding: [40, 40], maxZoom: 12 });
        setTimeout(() => map.invalidateSize(), 200);
        return {
            focus(id) { const m = markers.get(id); if (m) { map.setView(m.getLatLng(), 13); m.openPopup(); } },
            destroy() { map.remove(); },
        };
    } catch (e) {
        el.innerHTML = `<div class="state" role="alert" style="height:100%;display:grid;place-content:center"><h3>Mapa indisponível</h3><p>${esc(e.message)} Use a lista de locais enquanto isso.</p></div>`;
        return { focus() {}, destroy() {} };
    }
}
