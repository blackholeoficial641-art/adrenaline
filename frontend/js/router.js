// Router por hash (#/rota?x=1): funciona com qualquer servidor estático, sem configuração de fallback.
import { auth } from "./auth.js";
import { esc } from "./utils.js";

const routes = [];
let cleanup = null;
let seq = 0;

export const route = (pattern, loader, opts = {}) => {
    const keys = [];
    const re = new RegExp("^" + pattern.replace(/:([a-z_]+)/g, (_, k) => (keys.push(k), "([^/]+)")) + "/?$");
    routes.push({ re, keys, loader, ...opts });
};

export const navigate = (path) => { location.hash = path.startsWith("#") ? path : "#" + path; };
export const current = () => {
    const raw = location.hash.slice(1) || "/";
    const [path, query = ""] = raw.split("?");
    return { path, query: Object.fromEntries(new URLSearchParams(query)), raw };
};

export async function resolve(appEl, hooks) {
    const { path, query, raw } = current();
    const mySeq = ++seq;
    if (cleanup) { try { cleanup(); } catch { /* ignora */ } cleanup = null; }
    let match = null, params = {};
    for (const r of routes) {
        const m = r.re.exec(path);
        if (m) { match = r; r.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1]))); break; }
    }
    // Cada render escreve numa "view" própria: se o usuário navegar no meio de um fetch, a view antiga fica órfã e inofensiva.
    const view = document.createElement("div");
    appEl.replaceChildren(view);
    hooks.beforeRender(path);
    let loader = match ? match.loader : () => import("./pages/misc.js").then((m) => m.notFound);
    if (match?.auth) {
        if (!auth.user) return navigate(`/login?next=${encodeURIComponent(raw)}`);
        if (match.auth !== true && auth.user.role !== match.auth) loader = () => import("./pages/misc.js").then((m) => m.forbidden);
    }
    try {
        const render = await loader();
        if (mySeq !== seq) return;
        const result = await render({ view, params, query, navigate });
        if (mySeq === seq && typeof result === "function") cleanup = result;
    } catch (e) {
        console.error(e);
        if (mySeq === seq) view.innerHTML = `<section class="page"><div class="state"><div class="big">⚠️</div><h3>Ops, algo falhou</h3><p>${esc(e.message || "Erro inesperado.")}</p></div></section>`;
    }
    if (mySeq === seq) hooks.afterRender(view);
}
