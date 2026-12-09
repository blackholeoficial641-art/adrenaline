import Constants from 'expo-constants';

export interface ApiList<T> { items: T[] }
export interface Category { id: number; name: string; slug: string; icon?: string | null; description?: string | null }
export interface SportCategory { id: number; name: string; slug: string; icon?: string | null }
export interface Sport {
  id: number; name: string; slug: string; description?: string | null; difficulty?: string | null;
  category?: SportCategory; categories?: SportCategory[];
}
export interface Location {
  id: number; name: string; city: string; state: string; address?: string | null;
  latitude?: number | null; longitude?: number | null;
  opening_time?: string | null; closing_time?: string | null; open_days?: number[];
  weekly_hours?: Record<string, { opening_time: string; closing_time: string }> | null;
  description?: string | null; avg_price?: number | null; price_note?: string | null; rating?: number | null; reviews_count?: number;
  capacity?: number; accepts_reservations?: boolean;
  photos?: Array<{ url: string; alt?: string | null }>;
  sports?: Array<{ id: number; name: string }>;
  accessibility_notes?: string | null; safety_notes?: string | null;
}
export interface AvailabilitySlot { time: string; capacity: number; booked: number; available: number }
export interface Reservation {
  id: number; code: string; status: string; starts_at: string; party_size: number;
  total_price: number; payment_method: string;
  location: { id: number; name: string; city: string; state: string };
}

function developmentHost(): string | null {
  const hostUri = Constants.expoConfig?.hostUri;
  if (!hostUri) return null;
  if (hostUri.startsWith('[')) {
    const end = hostUri.indexOf(']');
    return end > 0 ? hostUri.slice(1, end) : null;
  }
  return hostUri.split(':')[0] || null;
}

const configuredUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
const apiOrigin = configuredUrl || ('http://' + (developmentHost() || '127.0.0.1') + ':5000');
export const API_BASE = apiOrigin.endsWith('/api') ? apiOrigin : apiOrigin + '/api';
export const API_ORIGIN = API_BASE.replace(/\/api\/?$/, '');

export function imageUri(path?: string | null): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  return API_ORIGIN + '/' + path.replace(/^\/+/, '');
}

async function request<T>(method: 'GET' | 'POST' | 'PATCH', path: string, body?: unknown, token?: string | null): Promise<T> {
  const normalizedPath = path.startsWith('/') ? path : '/' + path;
  const headers: Record<string, string> = { Accept: 'application/json' };
  const isMultipart = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && !isMultipart) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = 'Bearer ' + token;
  let response: Response;
  try {
    response = await fetch(API_BASE + normalizedPath, {
      method, headers, body: body === undefined ? undefined : isMultipart ? body : JSON.stringify(body),
    });
  } catch {
    throw new Error('Não conectou à API em ' + API_BASE + '. Confira se o back-end está ligado e acessível pelo celular.');
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.error?.message || ('A API respondeu com erro ' + response.status + '.'));
  return payload as T;
}

export const apiGet = <T,>(path: string, token?: string | null) => request<T>('GET', path, undefined, token);
export const apiPost = <T,>(path: string, body: unknown, token?: string | null) => request<T>('POST', path, body, token);

export const apiPatch = <T,>(path: string, body: unknown, token?: string | null) => request<T>('PATCH', path, body, token);

