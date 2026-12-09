export type GeocodeResult = {
  latitude: number;
  longitude: number;
  precision: 'address' | 'city';
};

type AddressQuery = {
  street?: string;
  city: string;
  state: string;
  postalCode?: string;
};

type NominatimResult = { lat?: string; lon?: string };

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
const REQUEST_INTERVAL_MS = 1100;
const cache = new Map<string, { latitude: number; longitude: number } | null>();

let lastRequestAt = 0;
let requestQueue: Promise<unknown> = Promise.resolve();

const normalize = (value: string) => value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');
const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function search(query: string): Promise<{ latitude: number; longitude: number } | null> {
  const key = normalize(query);
  if (cache.has(key)) return Promise.resolve(cache.get(key) ?? null);

  const request = requestQueue.then(async () => {
    if (cache.has(key)) return cache.get(key) ?? null;
    const waitMs = Math.max(0, REQUEST_INTERVAL_MS - (Date.now() - lastRequestAt));
    if (waitMs) await delay(waitMs);

    const params = new URLSearchParams({ q: query, format: 'jsonv2', limit: '1', countrycodes: 'br' });
    const response = await fetch(NOMINATIM_URL + '?' + params.toString(), {
      headers: { Accept: 'application/json', 'User-Agent': 'AdrenalineTCC/1.0' },
    });
    lastRequestAt = Date.now();
    if (!response.ok) {
      if (response.status === 429) throw new Error('O serviço de localização está ocupado. Aguarde um pouco e tente novamente.');
      throw new Error('Não foi possível consultar o serviço de localização.');
    }

    const results = await response.json() as NominatimResult[];
    const first = Array.isArray(results) ? results[0] : undefined;
    const latitude = Number(first?.lat);
    const longitude = Number(first?.lon);
    const result = first && Number.isFinite(latitude) && Number.isFinite(longitude) ? { latitude, longitude } : null;
    cache.set(key, result);
    return result;
  });
  requestQueue = request.then(() => undefined, () => undefined);
  return request;
}

export async function geocodeAddress({ street = '', city, state, postalCode = '' }: AddressQuery): Promise<GeocodeResult> {
  if (!city.trim() || !state.trim()) throw new Error('Cidade e UF são necessárias para localizar o endereço.');

  const exactQuery = [street, postalCode, city, state, 'Brasil'].filter(Boolean).join(', ');
  if (street.trim() || postalCode.trim()) {
    const exact = await search(exactQuery);
    if (exact) return { ...exact, precision: 'address' };
  }

  const approximate = await search([city, state, 'Brasil'].join(', '));
  if (approximate) return { ...approximate, precision: 'city' };
  throw new Error('Não encontrei o endereço nem a cidade. Confira os dados.');
}
