import { api } from "./api.js";
import { API_BASE } from "./config.js";
import { getToken, setToken } from "./session.js";

export const auth = { user: null, unread: 0 };
const listeners = new Set();
export const onAuthChange = (fn) => listeners.add(fn);
const emit = () => listeners.forEach((fn) => fn(auth.user));

export async function initAuth() {
    if (!getToken()) return;
    try { auth.user = (await api.get("/auth/me")).user; }
    catch (e) { if (e.status === 401 || e.status === 403) setToken(null); }
}

function accept({ access_token, user }) { setToken(access_token); auth.user = user; emit(); return user; }
export const login = async (email, password) => accept(await api.post("/auth/login", { email, password }));
export const register = async (payload) => accept(await api.post("/auth/register", payload));
export const exchangeOAuthCode = async (code) => accept(await api.post("/auth/oauth/exchange", { code }));
export const oauthStartUrl = (provider, next = "/") => `${API_BASE}/auth/oauth/${encodeURIComponent(provider)}?next=${encodeURIComponent(next)}`;
export function logout() { setToken(null); auth.user = null; auth.unread = 0; emit(); }
export async function refreshUser() { auth.user = (await api.get("/users/me")); emit(); return auth.user; }

export async function refreshUnread() {
    if (!auth.user) return;
    try { auth.unread = (await api.get("/notifications", { unread: 1, per_page: 1 })).unread_count; emit(); } catch { /* silencioso */ }
}
export const isUser = () => auth.user?.role === "USER";
export const isCompany = () => auth.user?.role === "COMPANY";
