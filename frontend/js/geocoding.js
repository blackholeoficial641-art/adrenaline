const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const CACHE_PREFIX = "adrenaline:nominatim:v1:";
const REQUEST_INTERVAL_MS = 1100;

let lastRequestAt = 0;
const memoryCache = new Map();

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const normalize = (value) => String(value || "").trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");

function readCache(query) {
    const key = normalize(query);
    if (memoryCache.has(key)) return memoryCache.get(key);
    try {
        const cached = localStorage.getItem(CACHE_PREFIX + key);
        if (cached) {
            const value = JSON.parse(cached);
            memoryCache.set(key, value);
            return value;
        }
    } catch { /* Storage can be unavailable in private browsing. */ }
    return undefined;
}

function writeCache(query, value) {
    const key = normalize(query);
    memoryCache.set(key, value);
    try { localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(value)); } catch { /* Cache is optional. */ }
}

async function searchNominatim(query) {
    const cached = readCache(query);
    if (cached !== undefined) return cached;

    const waitMs = Math.max(0, REQUEST_INTERVAL_MS - (Date.now() - lastRequestAt));
    if (waitMs) await wait(waitMs);

    const params = new URLSearchParams({ q: query, format: "jsonv2", limit: "1", countrycodes: "br" });
    const response = await fetch(`${NOMINATIM_URL}?${params}`, {
        headers: { Accept: "application/json" },
        referrerPolicy: "strict-origin-when-cross-origin",
    });
    lastRequestAt = Date.now();
    if (!response.ok) {
        if (response.status === 429) throw new Error("O serviço de localização está ocupado. Aguarde um pouco e tente novamente.");
        throw new Error("Não foi possível consultar o serviço de localização agora.");
    }

    const results = await response.json();
    const first = Array.isArray(results) ? results[0] : null;
    const result = first && Number.isFinite(Number(first.lat)) && Number.isFinite(Number(first.lon))
        ? { latitude: Number(first.lat), longitude: Number(first.lon), label: first.display_name || query }
        : null;
    writeCache(query, result);
    return result;
}

/** Localiza endereço brasileiro com busca exata e fallback para cidade + UF. */
export async function geocodeAddress({ street = "", city = "", state = "", postalCode = "" } = {}) {
    const cityState = [city, state, "Brasil"].filter(Boolean).join(", ");
    if (!city || !state) throw new Error("Preencha cidade e UF para localizar o endereço.");

    const exactAddress = [street, postalCode, city, state, "Brasil"].filter(Boolean).join(", ");
    const exactResult = street || postalCode ? await searchNominatim(exactAddress) : null;
    if (exactResult) return { ...exactResult, precision: "address" };

    const fallbackResult = await searchNominatim(cityState);
    if (fallbackResult) return { ...fallbackResult, precision: "city" };
    throw new Error("Não encontrei esse endereço nem a cidade. Confira os dados ou informe as coordenadas manualmente.");
}
