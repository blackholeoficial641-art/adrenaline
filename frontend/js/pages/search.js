import { api } from "../api.js";
import { eventRow, locationCard, sportCard } from "../components/cards.js";
import { emptyState, loadInto } from "../components/ui.js";
import { navigate } from "../router.js";
import { $, html, mount, qs } from "../utils.js";

export async function render({ view, query }) {
    const q = query.q || "", type = query.type || "all";
    mount(view, html`<section class="page"><div class="page-head"><p class="subtitle">EXPLORAR</p><h1>O QUE VOCÊ QUER <span>VIVER</span>?</h1></div>
        <form id="search-form" role="search" class="row search-row" style="margin-bottom:24px">
            <label class="sr-only" for="q">Pesquisar</label>
            <input id="q" name="q" type="search" value="${q}" placeholder="Esporte, local, cidade ou evento…" style="flex:1;padding:16px;border:1.5px solid var(--line);border-radius:10px;font:inherit">
            <button class="btn-primary" type="submit">Pesquisar</button></form>
        <p class="small muted" style="margin:-8px 0 24px">Quer filtrar por data, horário, preço, nível ou acessibilidade? <a href="#/locais">Abra a busca completa de locais →</a></p>
        <div class="tabs" role="tablist">${[["all", "Tudo"], ["sports", "Esportes"], ["locations", "Locais"], ["events", "Eventos"]].map(([k, l]) => html`<a href="#/pesquisa${qs({ q, type: k === "all" ? "" : k })}" class="${k === type ? "active" : ""}">${l}</a>`)}</div>
        <div id="results" aria-live="polite"></div></section>`);
    $("#search-form", view).addEventListener("submit", (e) => { e.preventDefault(); navigate("/pesquisa" + qs({ q: $("#q", view).value.trim(), type: type === "all" ? "" : type })); });
    loadInto($("#results", view), () => api.get("/search", { q, type }), (r) => {
        const total = r.sports.length + r.locations.length + r.events.length;
        if (!total) return emptyState({ icon: "🔎", title: q ? `Nada encontrado para “${q}”` : "Nada por aqui ainda", text: "Tente outro termo, como “surf”, “escalada” ou o nome de uma cidade." });
        return html`${r.sports.length ? html`<h2 style="margin:10px 0 18px">Esportes</h2><div class="grid-3">${r.sports.map(sportCard)}</div>` : ""}
            ${r.locations.length ? html`<h2 style="margin:40px 0 18px">Locais</h2><div class="grid-3">${r.locations.map(locationCard)}</div>` : ""}
            ${r.events.length ? html`<h2 style="margin:40px 0 18px">Eventos</h2><div class="event-list">${r.events.map(eventRow)}</div>` : ""}`;
    }, { skeleton: 3 });
}
