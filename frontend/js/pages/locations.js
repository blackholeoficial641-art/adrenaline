import { api, ApiError } from "../api.js";
import { auth, isUser } from "../auth.js";
import { eventRow, locationCard } from "../components/cards.js";
import { createMap } from "../components/map.js";
import { bindStarInput, emptyState, field, formData, loadInto, media, pager, showFormError, starInput, stars, submitting, toast } from "../components/ui.js";
import { navigate } from "../router.js";
import { $, $$, WEEKDAYS, esc, html, money, mount, qs, todayISO } from "../utils.js";

export const filtersForm = (q, sports, cats, action = "/locais") => html`<form class="filters" id="filters" role="search" aria-label="Filtrar locais">
    ${field({ name: "q", label: "Buscar", value: q.q || "", attrs: 'placeholder="Local, cidade ou esporte"' })}
    ${field({ name: "sport", label: "Esporte", as: "select", value: q.sport || "", options: [["", "Todos"], ...sports.map((s) => [s.id, s.name])] })}
    ${field({ name: "category", label: "Categoria", as: "select", value: q.category || "", options: [["", "Todas"], ...cats.map((c) => [c.id, c.name])] })}
    ${field({ name: "max_price", label: "Preço máx. (R$)", type: "number", value: q.max_price || "", attrs: 'min="0" step="10"' })}
    ${field({ name: "sort", label: "Ordenar", as: "select", value: q.sort || "relevance", options: [["relevance", "Relevância"], ["rating", "Melhor avaliados"], ["price_asc", "Menor preço"], ["price_desc", "Maior preço"], ["newest", "Mais recentes"]] })}
    <button class="btn-primary sm" type="submit" style="height:46px">Filtrar</button></form>`;

export function bindFilters(view, base) {
    $("#filters", view).addEventListener("submit", (e) => {
        e.preventDefault();
        navigate(base + qs(formData(e.target)));
    });
}

export async function renderList({ view, query }) {
    mount(view, html`<section class="page"><div class="page-head row between"><div><p class="subtitle">LOCAIS</p><h1>ONDE VIVER A <span>AVENTURA</span></h1>
        <p>Escolas, parques e operadores de esportes radicais para você reservar.</p></div>
        <a class="btn-secondary" href="#/mapa${qs({ sport: query.sport, category: query.category, q: query.q })}">🗺️ Ver no mapa</a></div>
        <div id="filters-wrap"></div><div id="loc-list" aria-live="polite"></div></section>`);
    const [sports, cats] = await Promise.all([api.get("/sports").then((r) => r.items).catch(() => []), api.get("/categories").then((r) => r.items).catch(() => [])]);
    mount($("#filters-wrap", view), filtersForm(query, sports, cats));
    bindFilters(view, "/locais");
    const page = Number(query.page || 1);
    const { page: _p, ...rest } = query;
    loadInto($("#loc-list", view), () => api.get("/locations", { ...rest, page, per_page: 9 }),
        ({ items, meta }) => items.length ? html`<p class="muted small" style="margin-bottom:16px">${meta.total} local(is) encontrado(s)</p><div class="grid-3">${items.map(locationCard)}</div>${pager(meta, (p) => `#/locais${qs({ ...rest, page: p })}`)}`
            : emptyState({ icon: "📍", title: "Nenhum local encontrado", text: "Tente alterar seus filtros ou buscar outro termo.", action: html`<a class="btn-primary sm" href="#/locais">Limpar filtros</a>` }), { skeleton: 6 });
}

export async function renderMap({ view, query }) {
    mount(view, html`<section class="page"><div class="page-head"><p class="subtitle">MAPA</p><h1>LOCAIS NO <span>MAPA</span></h1></div>
        <div id="filters-wrap"></div><div class="map-section"><div class="map-box tall" id="map-box"></div><div class="map-list" id="map-list" style="max-height:none"></div></div></section>`);
    const [sports, cats] = await Promise.all([api.get("/sports").then((r) => r.items).catch(() => []), api.get("/categories").then((r) => r.items).catch(() => [])]);
    mount($("#filters-wrap", view), filtersForm(query, sports, cats));
    bindFilters(view, "/mapa");
    let handle;
    try {
        const { items } = await api.get("/locations", { ...query, per_page: 100 });
        if (!view.isConnected) return;
        mount($("#map-list", view), items.length ? html`${items.map((l) => html`<button type="button" class="mini-loc" data-id="${l.id}" style="text-align:left;width:100%"><strong>${l.name}</strong><div class="small muted">${l.city}/${l.state} • ${l.price_note || money(l.avg_price)}</div></button>`)}`
            : emptyState({ icon: "📍", title: "Nenhum local encontrado", text: "Tente alterar seus filtros." }));
        handle = await createMap($("#map-box", view), items, { scroll: true });
        $$("#map-list [data-id]", view).forEach((b) => b.addEventListener("click", () => handle.focus(Number(b.dataset.id))));
    } catch (e) { mount($("#map-list", view), emptyState({ icon: "⚠️", title: "Erro ao carregar", text: e.message })); }
    return () => handle?.destroy();
}

/* ------------------------- Detalhe do local ------------------------- */
const DAYS = (list) => (list.length === 7 ? "Todos os dias" : list.map((d) => WEEKDAYS[d]).join(", "));

export async function renderDetail({ view, params }) {
    mount(view, html`<section class="page"><div id="loc-root"><div class="skeleton" style="height:420px"></div></div></section>`);
    const root = $("#loc-root", view);
    let loc;
    try { loc = await api.get(`/locations/${params.id}`); }
    catch (e) { return mount(root, emptyState({ icon: e.status === 404 ? "🧭" : "⚠️", title: e.status === 404 ? "Local não encontrado" : "Erro ao carregar", text: e.message, action: html`<a class="btn-primary sm" href="#/locais">Ver locais</a>` })); }
    document.title = `${loc.name} | Adrenaline`;
    const photos = loc.photos.length ? loc.photos.slice(0, 3) : [{ url: null, alt: "" }];
    mount(root, html`
        <p class="crumbs"><a href="#/locais">Locais</a> / ${loc.city} / ${loc.name}</p>
        <div class="gallery ${photos.length === 1 ? "single" : ""}">${photos.map((p) => media({ url: p.url, emoji: "📍", cls: "", label: p.alt || loc.name }))}</div>
        <div class="detail"><div>
            <h1>${loc.name}</h1>
            <div class="row"><span>${stars(loc.rating)}</span><span class="muted small">${loc.rating ? `${loc.rating} · ${loc.reviews_count} avaliação(ões)` : "Ainda sem avaliações"}</span><span class="muted small">📍 ${loc.city}/${loc.state}</span></div>
            <section><h2>Sobre</h2><p style="line-height:1.7" class="muted">${loc.description || "Sem descrição."}</p>
            ${loc.company ? html`<p class="small muted" style="margin-top:8px">Por ${loc.company.name}</p>` : html`<p class="small muted" style="margin-top:8px">Informação de catálogo do Flowstate</p>`}</section>
            <section><h2>Esportes</h2><div class="row">${loc.sports.map((s) => html`<a class="chip" href="#/esportes/${s.id}">${s.name}</a>`)}</div></section>
            <section><h2>Localização</h2><p>${loc.address ? `${loc.address} — ` : ""}${loc.city}/${loc.state}</p>
                ${loc.latitude !== null && loc.longitude !== null ? html`<div class="map-box" id="loc-map" style="height:300px;margin-top:12px"></div>
                <p class="small" style="margin-top:8px"><a class="btn-ghost" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${loc.latitude}&mlon=${loc.longitude}#map=15/${loc.latitude}/${loc.longitude}">Abrir no OpenStreetMap ↗</a></p>` : html`<p class="small muted">Endereço e coordenadas ainda não confirmados.</p>`}</section>
            <section><h2>Preço e horários</h2><div class="facts">
                <div class="fact"><b>Valor informado</b><span class="price">${loc.price_note || (loc.avg_price !== null && loc.avg_price !== undefined ? `${money(loc.avg_price)} por pessoa` : "Consulte o operador")}</span></div>
                <div class="fact"><b>Horário</b>${loc.opening_time && loc.closing_time ? `${loc.opening_time} – ${loc.closing_time}` : "Não informado"}</div>
                <div class="fact"><b>Dias</b>${loc.open_days?.length ? DAYS(loc.open_days) : "Não informado"}</div>
                ${loc.accepts_reservations ? html`<div class="fact"><b>Capacidade</b>${loc.capacity} por horário</div>` : html`<div class="fact"><b>Reserva online</b>Indisponível neste cadastro</div>`}</div></section>
            <section><h2>Eventos</h2><div id="loc-events"></div></section>
            <section><h2>Avaliações</h2><div id="review-form"></div><div id="loc-reviews"></div></section>
        </div>
        <aside class="booking panel" aria-labelledby="book-h"><h2 id="book-h">Reservar</h2><div id="booking"></div></aside></div>`);

    const mapPromise = loc.latitude !== null && loc.longitude !== null
        ? createMap($("#loc-map", view), [loc], { single: true }) : Promise.resolve({ destroy() {} });
    loadInto($("#loc-events", view), () => api.get("/events", { location: loc.id, per_page: 5 }),
        ({ items }) => items.length ? html`<div class="event-list">${items.map(eventRow)}</div>` : emptyState({ icon: "📅", title: "Nenhum evento agendado neste local" }), { skeleton: 1 });
    const loadReviews = () => loadInto($("#loc-reviews", view), () => api.get(`/locations/${loc.id}/reviews`, { per_page: 20 }),
        ({ items }) => items.length ? html`${items.map((r) => html`<article class="review"><header><strong>${r.user.name}</strong><span>${stars(r.rating)}</span></header><p class="muted">${r.comment || ""}</p></article>`)}`
            : emptyState({ icon: "💬", title: "Ainda não há avaliações", text: "Reserve e seja o primeiro a avaliar." }), { skeleton: 1 });
    loadReviews();
    setupReviewForm(view, loc, loadReviews);
    setupBooking(view, loc);
    const map = await mapPromise;
    return () => map.destroy();
}

async function setupReviewForm(view, loc, reload) {
    if (!isUser()) return;
    let items = [];
    try { items = (await api.get("/reservations", { reviewable: 1, location_id: loc.id })).items; } catch { return; }
    if (!items.length || !view.isConnected) return;
    const box = $("#review-form", view);
    mount(box, html`<form class="panel" id="rv-form" novalidate style="margin-bottom:20px"><h3>Avalie sua experiência</h3>
        ${starInput()}${field({ name: "comment", label: "Comentário", as: "textarea", attrs: 'maxlength="2000"' })}
        <button class="btn-primary sm" type="submit">Publicar avaliação</button></form>`);
    bindStarInput(box);
    const form = $("#rv-form", box);
    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const d = formData(form);
        try {
            await submitting($("button", form), () => api.post("/reviews", { reservation_id: items[0].id, rating: Number(d.rating), comment: d.comment }));
            toast("Avaliação publicada. Obrigado!", "success");
            box.innerHTML = ""; reload();
        } catch (err) { showFormError(form, err); }
    });
}

function setupBooking(view, loc) {
    const el = $("#booking", view);
    const state = { time: null, available: 0 };
    if (!loc.accepts_reservations) return mount(el, html`<p class="muted">Este local não está aceitando reservas online no momento.</p>`);
    if (auth.user && !isUser()) return mount(el, html`<p class="muted">Contas de empresa não podem fazer reservas.</p>`);
    mount(el, html`<form id="book-form" novalidate>
        ${field({ name: "date", label: "Data", type: "date", required: true, value: "", attrs: `min="${todayISO()}"` })}
        <div class="field" data-field="time"><span class="label" style="font-weight:700;font-size:14px;display:block;margin-bottom:7px" id="slots-l">Horário</span><div class="slots" id="slots" role="group" aria-labelledby="slots-l" aria-live="polite"><span class="muted small">Escolha uma data.</span></div></div>
        ${field({ name: "party_size", label: "Pessoas", type: "number", value: "1", required: true, attrs: 'min="1" max="50"' })}
        <div class="total-line"><span>Total</span><span id="total">${money(loc.avg_price)}</span></div>
        <button class="btn-primary" style="width:100%" type="submit">${auth.user ? "Confirmar reserva" : "Entrar para reservar"}</button>
        <p class="small muted" style="margin-top:10px">Cancelamento gratuito até 24h antes do horário.</p></form>`);
    const form = $("#book-form", el), slotsEl = $("#slots", el), party = form.elements.party_size;
    const total = () => { $("#total", el).textContent = money((loc.avg_price || 0) * (Number(party.value) || 0)); };
    party.addEventListener("input", total);

    async function loadSlots() {
        state.time = null;
        const date = form.elements.date.value;
        if (!date) return;
        mount(slotsEl, html`<span class="muted small">Carregando horários…</span>`);
        try {
            const { slots } = await api.get(`/locations/${loc.id}/availability`, { date });
            mount(slotsEl, slots.length ? html`${slots.map((s) => html`<button type="button" class="slot" data-time="${s.time}" data-av="${s.available}" aria-pressed="false" ${s.available < 1 ? "disabled" : ""}>${s.time}<small>${s.available < 1 ? "esgotado" : `${s.available} vagas`}</small></button>`)}` : html`<span class="muted small">Fechado neste dia.</span>`);
        } catch (e) { mount(slotsEl, html`<span class="muted small" role="alert">${e.message}</span>`); }
    }
    form.elements.date.addEventListener("change", loadSlots);
    slotsEl.addEventListener("click", (e) => {
        const b = e.target.closest(".slot");
        if (!b || b.disabled) return;
        $$(".slot", slotsEl).forEach((s) => s.setAttribute("aria-pressed", String(s === b)));
        state.time = b.dataset.time; state.available = Number(b.dataset.av);
        party.max = Math.min(50, state.available);
        if (Number(party.value) > state.available) { party.value = state.available; total(); }
    });
    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!auth.user) return navigate(`/login?next=${encodeURIComponent(`/locais/${loc.id}`)}`);
        const d = formData(form);
        if (!d.date || !state.time) return showFormError(form, new ApiError(422, "validation_error", "", { time: !d.date ? "Escolha uma data primeiro." : "Escolha um horário." }));
        try {
            await submitting($("button[type=submit]", form), () => api.post("/reservations", { location_id: loc.id, date: d.date, time: state.time, party_size: Number(d.party_size) }));
            toast("Reserva confirmada! 🎉", "success");
            navigate("/minhas-reservas");
        } catch (err) {
            showFormError(form, err);
            if (err.code === "insufficient_capacity") { toast(err.message, "error"); loadSlots(); }
        }
    });
}
