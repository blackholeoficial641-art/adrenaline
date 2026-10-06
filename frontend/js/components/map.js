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

const popupHtml = (l) => `<div class="popup"><h4>${esc(l.name)}</h4><div>${esc(l.city)}/${esc(l.state)}</div>
    <div>${l.rating ? "★ " + l.rating + " · " : ""}${esc(money(l.avg_price))}</div><a href="#/locais/${l.id}">Ver local →</a></div>`;

/** Desenha locais num mapa Leaflet. Retorna { focus(id), destroy() }. Em caso de falha, mostra aviso acessível. */
export async function createMap(el, locations, { single = false, scroll = false } = {}) {
    try {
        const L = await loadLeaflet();
        if (!el.isConnected) return { focus() {}, destroy() {} };
        const map = L.map(el, { scrollWheelZoom: scroll }).setView(MAP.center, MAP.zoom);
        L.tileLayer(MAP.tileUrl, { attribution: MAP.attribution, maxZoom: 19 }).addTo(map);
        const markers = new Map();
        locations.forEach((l) => {
            if (l.latitude == null || l.longitude == null) return;
            const m = L.marker([l.latitude, l.longitude], { title: l.name, alt: l.name }).addTo(map).bindPopup(popupHtml(l));
            markers.set(l.id, m);
        });
        const pts = locations.filter((l) => l.latitude != null).map((l) => [l.latitude, l.longitude]);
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
