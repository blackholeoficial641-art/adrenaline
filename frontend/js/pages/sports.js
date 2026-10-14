import { api } from "../api.js";
import { eventRow, locationCard, sportCard } from "../components/cards.js";
import { emptyState, field, loadInto, pager } from "../components/ui.js";
import { $, DIFFICULTY, ENVIRONMENT, FOCUS, MODALITY, html, mount, qs } from "../utils.js";

export async function renderList({ view, query }) {
    mount(view, html`<section class="page"><div class="page-head"><p class="subtitle">CATÁLOGO</p><h1>EXPLORE <span>ATIVIDADES</span></h1>
        <p>Todas as modalidades em um só lugar. Filtre por categoria e descubra novas aventuras.</p></div>
        <form id="sports-filter" class="filters" role="search" aria-label="Filtrar atividades">
            ${field({ name: "q", label: "Atividade", value: query.q || "", attrs: 'placeholder="Buscar modalidade"' })}
            ${field({ name: "difficulty", label: "Nível", as: "select", value: query.difficulty || "", options: [["", "Todos"], ["easy", "Iniciante"], ["medium", "Intermediário"], ["hard", "Avançado"]] })}
            <button class="btn-primary sm" type="submit">Filtrar</button></form>
        <div id="cat-tabs" class="tabs" role="tablist" aria-label="Categorias"></div><div id="sports-list" aria-live="polite"></div></section>`);
    const cats = await api.get("/categories").then((r) => r.items).catch(() => []);
    const active = query.category || "";
    const page = Number(query.page || 1);
    const filters = { category: active || undefined, q: query.q || undefined, difficulty: query.difficulty || undefined };
    mount($("#cat-tabs", view), html`<a href="#/esportes${qs({ q: query.q, difficulty: query.difficulty })}" class="${!active ? "active" : ""}">Todas</a>${cats.map((c) => html`<a href="#/esportes${qs({ ...filters, category: c.id, page: undefined })}" class="${String(c.id) === active ? "active" : ""}">${c.icon} ${c.name}</a>`)}`);
    $("#sports-filter", view).addEventListener("submit", (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        location.hash = `#/esportes${qs({ category: active, q: form.get("q"), difficulty: form.get("difficulty") })}`;
    });
    loadInto($("#sports-list", view), () => api.get("/sports", { ...filters, page, per_page: 48 }),
        ({ items, meta }) => items.length ? html`<p class="muted small">${meta.total} modalidade(s) no catálogo</p><div class="grid-3" style="margin-top:16px">${items.map(sportCard)}</div>${pager(meta, (p) => `#/esportes${qs({ ...filters, page: p })}`)}`
            : emptyState({ icon: "🏄", title: "Nenhuma atividade encontrada", text: "Tente outro termo, nível ou categoria.", action: html`<a class="btn-primary sm" href="#/esportes">Limpar filtros</a>` }), { skeleton: 6 });
}

export async function renderDetail({ view, params }) {
    mount(view, html`<section class="page"><div id="sport-head"></div></section>`);
    const head = $("#sport-head", view);
    let s;
    try { s = await api.get(`/sports/${params.id}`); }
    catch (e) { return mount(head, emptyState({ icon: e.status === 404 ? "🧭" : "⚠️", title: e.status === 404 ? "Esporte não encontrado" : "Erro ao carregar", text: e.message, action: html`<a class="btn-primary sm" href="#/esportes">Ver esportes</a>` })); }
    document.title = `${s.name} | Adrenaline`;
    const sportCategories = s.categories?.length ? s.categories : [s.category];
    mount(head, html`<p class="crumbs"><a href="#/esportes">Catálogo</a> / ${sportCategories.map((category) => category.name).join(" · ")} / ${s.name}</p>
        <div><div class="row">${sportCategories.map((category) => html`<span class="badge">${category.icon} ${category.name}</span>`)}</div><h1 style="font-size:clamp(36px,5vw,56px);margin:12px 0">${s.name}</h1>
            <p class="muted" style="line-height:1.7;margin-bottom:20px">${s.description}</p>
            <div class="facts"><div class="fact"><b>Dificuldade</b>${DIFFICULTY[s.difficulty]}</div><div class="fact"><b>Ambiente</b>${ENVIRONMENT[s.environment]}</div>
            <div class="fact"><b>Foco</b>${FOCUS[s.focus]}</div><div class="fact"><b>Formato</b>${MODALITY[s.modality]}</div>
            <div class="fact"><b>Adrenalina</b><span class="stars" role="img" aria-label="${s.intensity} de 5">${"⚡".repeat(s.intensity)}</span></div></div>
            <div class="row" style="margin-top:22px"><a class="btn-primary" href="#/locais?sport=${s.id}">Onde praticar →</a><a class="btn-secondary" href="#/quiz">Fazer o quiz</a></div></div>
        <div style="margin-top:60px"><h2 style="margin-bottom:20px">Locais para praticar ${s.name}</h2><div id="sp-locs"></div></div>
        <div style="margin-top:60px"><h2 style="margin-bottom:20px">Próximos eventos</h2><div id="sp-events"></div></div>`);
    loadInto($("#sp-locs", view), () => api.get("/locations", { sport: s.id, per_page: 6 }),
        ({ items }) => items.length ? html`<div class="grid-3">${items.map(locationCard)}</div>` : emptyState({ icon: "📍", title: "Ainda não há locais para este esporte" }));
    loadInto($("#sp-events", view), () => api.get("/events", { sport: s.id, per_page: 5 }),
        ({ items }) => items.length ? html`<div class="event-list">${items.map(eventRow)}</div>` : emptyState({ icon: "📅", title: "Nenhum evento agendado", text: "Novos eventos aparecerão aqui." }));
}
