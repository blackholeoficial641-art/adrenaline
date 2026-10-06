// Template tag seguro: tudo que é interpolado é escapado, exceto fragmentos criados por html``/raw().
const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ESC[c]);
const isHtml = (v) => v && typeof v === "object" && "__html" in v;
export const toHtml = (v) =>
    Array.isArray(v) ? v.map(toHtml).join("") : isHtml(v) ? v.__html : v === null || v === undefined || v === false ? "" : esc(v);
export function html(strings, ...vals) {
    let out = strings[0];
    vals.forEach((v, i) => (out += toHtml(v) + strings[i + 1]));
    return { __html: out };
}
export const raw = (s) => ({ __html: s });
export const mount = (el, view) => { el.innerHTML = toHtml(view); return el; };

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const money = (n) => (n === null || n === undefined ? "—" : Number(n) === 0 ? "Grátis" : BRL.format(n));
const DT = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeStyle: "short" });
const D = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long" });
export const fmtDateTime = (iso) => (iso ? DT.format(new Date(iso)) : "");
export const fmtDate = (iso) => (iso ? D.format(new Date(iso)) : "");
export const fmtTime = (iso) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
export function dayParts(iso) {
    const d = new Date(iso);
    return { day: String(d.getDate()).padStart(2, "0"), mon: d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "").toUpperCase() };
}
export function timeAgo(iso) {
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 60) return "agora";
    if (s < 3600) return `há ${Math.floor(s / 60)} min`;
    if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
    return `há ${Math.floor(s / 86400)} d`;
}
export const todayISO = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
export const qs = (obj) => {
    const p = new URLSearchParams();
    Object.entries(obj).forEach(([k, v]) => v !== undefined && v !== null && v !== "" && p.set(k, v));
    const s = p.toString();
    return s ? `?${s}` : "";
};
export const debounce = (fn, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

export const DIFFICULTY = { easy: "Fácil", medium: "Médio", hard: "Difícil" };
export const ENVIRONMENT = { water: "🌊 Água", land: "⛰️ Terra", air: "🪂 Ar" };
export const FOCUS = { speed: "Velocidade", technique: "Técnica", balanced: "Equilibrado" };
export const MODALITY = { individual: "Individual", group: "Em grupo", both: "Individual ou grupo" };
export const WEEKDAYS = { 1: "Seg", 2: "Ter", 3: "Qua", 4: "Qui", 5: "Sex", 6: "Sáb", 7: "Dom" };
export const RES_STATUS = {
    PENDING: ["Pendente", "warn"], CONFIRMED: ["Confirmada", "ok"], CANCELLED: ["Cancelada", "err"], COMPLETED: ["Concluída", "mute"],
};
