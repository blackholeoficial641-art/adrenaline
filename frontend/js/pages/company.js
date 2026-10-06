import { api } from "../api.js";
import { statusBadge } from "../components/cards.js";
import { confirmDialog, emptyState, errorState, field, formData, loading, loadInto, openModal, pager, showFormError, stars, submitting, toast } from "../components/ui.js";
import { $, $$, RES_STATUS, WEEKDAYS, fmtDateTime, html, money, mount, qs } from "../utils.js";

const TABS = [["/empresa", "Visão geral"], ["/empresa/local", "Meus locais"], ["/empresa/reservas", "Reservas"], ["/empresa/eventos", "Eventos"], ["/empresa/avaliacoes", "Avaliações"]];

function shell(view, active, title, actions = "") {
    mount(view, html`<section class="page"><div class="page-head row between"><div><p class="subtitle">PAINEL DA EMPRESA</p><h1>${title}</h1></div>${actions}</div>
        <nav class="company-nav" aria-label="Área da empresa">${TABS.map(([h, l]) => html`<a href="#${h}" class="${h === active ? "active" : ""}" ${h === active ? html`aria-current="page"` : ""}>${l}</a>`)}</nav>
        <div id="co-body" aria-live="polite"></div></section>`);
    return $("#co-body", view);
}

/* ---------------- Dashboard ---------------- */
export async function renderDashboard({ view }) {
    const body = shell(view, "/empresa", "VISÃO GERAL");
    await loadInto(body, () => api.get("/company/dashboard"), (d) => html`
        <p class="muted" style="margin-bottom:24px">${d.company.name}</p>
        <div class="stats">
            <div class="stat"><strong>${d.stats.reservations_today}</strong><span>Reservas hoje</span></div>
            <div class="stat"><strong>${d.stats.upcoming_reservations}</strong><span>Reservas futuras</span></div>
            <div class="stat"><strong>${d.stats.guests_upcoming}</strong><span>Pessoas esperadas</span></div>
            <div class="stat"><strong>${d.stats.upcoming_events}</strong><span>Eventos agendados</span></div>
            <div class="stat"><strong>${d.stats.locations}</strong><span>Locais ativos</span></div>
            <div class="stat"><strong>${d.stats.rating ?? "—"}</strong><span>Nota média (${d.stats.reviews} aval.)</span></div></div>
        <div class="row between" style="margin:30px 0 14px"><h2>Reservas recentes</h2><a class="btn-ghost" href="#/empresa/reservas">Ver todas →</a></div>
        ${d.recent_reservations.length ? html`<div class="stack">${d.recent_reservations.map(resItem)}</div>` : emptyState({ icon: "🎟️", title: "Ainda não há reservas", text: "Quando alguém reservar, aparecerá aqui." })}`, { skeleton: 3 });
}

const resItem = (r, actions = "") => html`<article class="list-item"><div class="grow"><h3>${r.event ? r.event.name : r.location.name} ${statusBadge(r.status, RES_STATUS)}</h3>
    <p class="muted small">${fmtDateTime(r.starts_at)} · ${r.party_size} pessoa(s) · ${money(r.total_price)} · ${r.user.name} (${r.user.email}) · ${r.code}</p></div>${actions}</article>`;

/* ---------------- Locais ---------------- */
function locationModal(loc, sports, done) {
    const mine = new Set((loc?.sports || []).map((s) => s.id));
    const days = new Set(loc?.open_days || [1, 2, 3, 4, 5, 6, 7]);
    openModal({ wide: true, title: loc ? "Editar local" : "Novo local", body: html`<form id="loc-form" novalidate>
        <div class="form-grid">${field({ name: "name", label: "Nome", value: loc?.name || "", required: true })}${field({ name: "avg_price", label: "Preço médio por pessoa (R$)", type: "number", value: loc?.avg_price ?? 0, attrs: 'min="0" step="0.01"' })}</div>
        ${field({ name: "description", label: "Descrição", as: "textarea", value: loc?.description || "" })}
        ${field({ name: "address", label: "Endereço", value: loc?.address || "", required: true })}
        <div class="form-grid">${field({ name: "city", label: "Cidade", value: loc?.city || "", required: true })}${field({ name: "state", label: "UF", value: loc?.state || "", required: true, attrs: 'maxlength="2"' })}
        ${field({ name: "latitude", label: "Latitude", type: "number", value: loc?.latitude ?? "", required: true, attrs: 'step="any" min="-90" max="90"', hint: "Ex.: -23.5505" })}${field({ name: "longitude", label: "Longitude", type: "number", value: loc?.longitude ?? "", required: true, attrs: 'step="any" min="-180" max="180"', hint: "Ex.: -46.6333" })}
        ${field({ name: "opening_time", label: "Abre às", type: "time", value: loc?.opening_time || "08:00", required: true })}${field({ name: "closing_time", label: "Fecha às", type: "time", value: loc?.closing_time || "18:00", required: true })}
        ${field({ name: "capacity", label: "Vagas por horário", type: "number", value: loc?.capacity ?? 10, required: true, attrs: 'min="1"' })}${field({ name: "slot_minutes", label: "Duração do horário (min)", type: "number", value: loc?.slot_minutes ?? 60, attrs: 'min="15" step="15"' })}</div>
        <fieldset class="field" data-field="open_days" style="border:0;padding:0"><legend>Dias de funcionamento</legend><div class="checks">${Object.entries(WEEKDAYS).map(([n, l]) => html`<label class="chip ${days.has(Number(n)) ? "on" : ""}"><input type="checkbox" name="open_days" value="${n}" ${days.has(Number(n)) ? "checked" : ""}> ${l}</label>`)}</div></fieldset>
        <fieldset class="field" data-field="sport_ids" style="border:0;padding:0"><legend>Esportes oferecidos</legend><div class="checks">${sports.map((s) => html`<label class="chip ${mine.has(s.id) ? "on" : ""}"><input type="checkbox" name="sport_ids" value="${s.id}" ${mine.has(s.id) ? "checked" : ""}> ${s.name}</label>`)}</div></fieldset>
        ${field({ name: "photos", label: "Fotos (uma URL por linha)", as: "textarea", value: (loc?.photos || []).map((p) => p.url).join("\n"), hint: "Use links https:// ou caminhos assets/imagens/arquivo.jpg." })}
        <label class="chip ${loc?.accepts_reservations === false ? "" : "on"}"><input type="checkbox" name="accepts_reservations" ${loc?.accepts_reservations === false ? "" : "checked"}> Aceita reservas online</label>
        ${loc ? html` <label class="chip ${loc.is_active ? "on" : ""}"><input type="checkbox" name="is_active" ${loc.is_active ? "checked" : ""}> Local ativo (visível ao público)</label>` : ""}
        <div class="modal-actions"><button class="btn-primary sm" type="submit">${loc ? "Salvar alterações" : "Criar local"}</button></div></form>`,
        onMount: (m, close) => {
            $$(".chip input", m).forEach((i) => i.addEventListener("change", () => i.closest(".chip").classList.toggle("on", i.checked)));
            const f = $("#loc-form", m);
            f.addEventListener("submit", async (e) => {
                e.preventDefault();
                const d = formData(f), num = (v) => (v === "" ? undefined : Number(v));
                const payload = { name: d.name, description: d.description, address: d.address, city: d.city, state: d.state, latitude: num(d.latitude), longitude: num(d.longitude),
                    avg_price: num(d.avg_price) ?? 0, opening_time: d.opening_time, closing_time: d.closing_time, capacity: num(d.capacity), slot_minutes: num(d.slot_minutes) ?? 60,
                    open_days: $$("input[name=open_days]:checked", f).map((i) => Number(i.value)), sport_ids: $$("input[name=sport_ids]:checked", f).map((i) => Number(i.value)),
                    photos: d.photos.split("\n").map((l) => l.trim()).filter(Boolean), accepts_reservations: !!$("input[name=accepts_reservations]", f).checked };
                if (loc) payload.is_active = !!$("input[name=is_active]", f).checked;
                try {
                    await submitting($("button[type=submit]", f), () => (loc ? api.patch(`/company/locations/${loc.id}`, payload) : api.post("/company/locations", payload)));
                    toast(loc ? "Local atualizado!" : "Local criado!", "success"); close(); done();
                } catch (err) { showFormError(f, err); }
            });
        } });
}

export async function renderLocais({ view }) {
    const body = shell(view, "/empresa/local", "MEUS LOCAIS", html`<button class="btn-primary" type="button" id="new-loc">+ Novo local</button>`);
    let sports = [];
    api.get("/sports").then((r) => { sports = r.items; }).catch(() => {});
    let items = [];
    const load = () => loadInto(body, async () => (items = (await api.get("/company/locations")).items), (list) => list.length
        ? html`<div class="stack">${list.map((l) => html`<article class="list-item"><div class="grow"><h3>${l.name} ${l.is_active ? "" : html`<span class="badge mute">Inativo</span>`}</h3>
            <p class="muted small">${l.city}/${l.state} · ${money(l.avg_price)} · ${l.opening_time}–${l.closing_time} · ${l.capacity} vagas/horário · ${l.sports.map((s) => s.name).join(", ") || "sem esportes"}</p>
            <p class="small">${stars(l.rating)} <span class="muted">${l.reviews_count} avaliação(ões)</span></p></div>
            <a class="btn-secondary sm" href="#/locais/${l.id}">Ver página</a><button type="button" class="btn-primary sm" data-edit="${l.id}">Editar</button></article>`)}</div>`
        : emptyState({ icon: "📍", title: "Você ainda não tem locais", text: "Cadastre seu primeiro local para começar a receber reservas.", action: html`<button class="btn-primary sm" type="button" id="empty-new">Cadastrar local</button>` }), { skeleton: 2 })
;
    $("#new-loc", view).addEventListener("click", () => locationModal(null, sports, load));
    body.addEventListener("click", (e) => {
        if (e.target.id === "empty-new") return locationModal(null, sports, load);
        const id = e.target.dataset?.edit;
        if (id) locationModal(items.find((l) => l.id === Number(id)), sports, load);
    });
    await load();
}

/* ---------------- Reservas ---------------- */
export async function renderReservas({ view, query }) {
    const body = shell(view, "/empresa/reservas", "RESERVAS");
    const status = query.status || "";
    const page = Number(query.page || 1);
    mount(body, html`<div class="tabs">${[["", "Todas"], ["CONFIRMED", "Confirmadas"], ["COMPLETED", "Concluídas"], ["CANCELLED", "Canceladas"]].map(([k, l]) => html`<a href="#/empresa/reservas${qs({ status: k })}" class="${k === status ? "active" : ""}">${l}</a>`)}</div><div id="res-body"></div>`);
    const el = $("#res-body", view);
    const load = () => loadInto(el, () => api.get("/company/reservations", { status, page, per_page: 20 }), ({ items, meta }) => items.length
        ? html`<div class="stack">${items.map((r) => resItem(r, html`${r.status === "CONFIRMED" && new Date(r.starts_at) <= new Date() ? html`<button class="btn-secondary sm" type="button" data-complete="${r.id}">Marcar concluída</button>` : ""}
            ${["CONFIRMED", "PENDING"].includes(r.status) ? html`<button class="btn-danger" type="button" data-cancel="${r.id}">Cancelar</button>` : ""}`))}</div>${pager(meta, (p) => `#/empresa/reservas${qs({ status, page: p })}`)}`
        : emptyState({ icon: "🎟️", title: "Nenhuma reserva encontrada", text: "Tente outro filtro." }));
    el.addEventListener("click", async (e) => {
        const { cancel, complete } = e.target.dataset;
        if (!cancel && !complete) return;
        try {
            if (cancel) {
                if (!await confirmDialog({ title: "Cancelar esta reserva?", text: "O cliente será notificado e as vagas serão liberadas.", confirmLabel: "Cancelar reserva", danger: true })) return;
                await api.patch(`/company/reservations/${cancel}/cancel`);
            } else await api.patch(`/company/reservations/${complete}/complete`);
            toast("Reserva atualizada.", "success"); load();
        } catch (err) { toast(err.message, "error"); }
    });
    await load();
}

/* ---------------- Eventos ---------------- */
function eventModal(ev, locations, sports, done) {
    const lv = (iso) => (iso ? iso.slice(0, 16) : "");
    openModal({ wide: true, title: ev ? "Editar evento" : "Novo evento", body: html`<form id="ev-form" novalidate>
        ${field({ name: "name", label: "Nome do evento", value: ev?.name || "", required: true })}${field({ name: "description", label: "Descrição", as: "textarea", value: ev?.description || "" })}
        <div class="form-grid">${field({ name: "location_id", label: "Local", as: "select", value: ev?.location.id || "", required: true, options: locations.map((l) => [l.id, l.name]) })}
        ${field({ name: "sport_id", label: "Esporte", as: "select", value: ev?.sport.id || "", required: true, options: sports.map((s) => [s.id, s.name]) })}
        ${field({ name: "starts_at", label: "Início", type: "datetime-local", value: lv(ev?.starts_at), required: true })}${field({ name: "ends_at", label: "Término (opcional)", type: "datetime-local", value: lv(ev?.ends_at) })}
        ${field({ name: "capacity", label: "Capacidade", type: "number", value: ev?.capacity ?? 20, required: true, attrs: 'min="1"' })}${field({ name: "price", label: "Preço por pessoa (R$)", type: "number", value: ev?.price ?? 0, attrs: 'min="0" step="0.01"' })}</div>
        ${field({ name: "image_url", label: "Imagem (URL, opcional)", value: ev?.image_url || "" })}
        ${ev ? field({ name: "status", label: "Status", as: "select", value: ev.status, options: [["SCHEDULED", "Agendado"], ["CANCELLED", "Cancelado (notifica participantes)"]] }) : ""}
        <div class="modal-actions"><button class="btn-primary sm" type="submit">${ev ? "Salvar" : "Criar evento"}</button></div></form>`,
        onMount: (m, close) => {
            const f = $("#ev-form", m);
            f.addEventListener("submit", async (e) => {
                e.preventDefault();
                const d = formData(f);
                const payload = { name: d.name, description: d.description, location_id: Number(d.location_id), sport_id: Number(d.sport_id), starts_at: d.starts_at, capacity: Number(d.capacity), price: Number(d.price || 0), image_url: d.image_url };
                if (d.ends_at) payload.ends_at = d.ends_at;
                if (ev) payload.status = d.status;
                try {
                    if (ev?.status === "SCHEDULED" && d.status === "CANCELLED" && !await confirmDialog({ title: "Cancelar evento?", text: "Todas as reservas serão canceladas e os participantes notificados.", confirmLabel: "Cancelar evento", danger: true })) return;
                    await submitting($("button[type=submit]", f), () => (ev ? api.patch(`/company/events/${ev.id}`, payload) : api.post("/company/events", payload)));
                    toast(ev ? "Evento atualizado!" : "Evento criado!", "success"); close(); done();
                } catch (err) { showFormError(f, err); }
            });
        } });
}

export async function renderEventos({ view }) {
    const body = shell(view, "/empresa/eventos", "MEUS EVENTOS", html`<button class="btn-primary" type="button" id="new-ev">+ Novo evento</button>`);
    let locations = [], sports = [], items = [];
    const ready = Promise.all([api.get("/company/locations").then((r) => (locations = r.items)), api.get("/sports").then((r) => (sports = r.items))]).catch(() => {});
    const load = () => loadInto(body, async () => (items = (await api.get("/company/events")).items), (list) => list.length
        ? html`<div class="stack">${list.map((e) => html`<article class="list-item"><div class="grow"><h3><a href="#/eventos/${e.id}">${e.name}</a> ${e.status === "CANCELLED" ? html`<span class="badge err">Cancelado</span>` : ""}</h3>
            <p class="muted small">${fmtDateTime(e.starts_at)} · ${e.location.name} · ${e.sport.name} · ${e.capacity - e.spots_left}/${e.capacity} vagas ocupadas · ${money(e.price)}</p></div>
            <button type="button" class="btn-primary sm" data-edit="${e.id}">Editar</button></article>`)}</div>`
        : emptyState({ icon: "📅", title: "Nenhum evento criado", text: "Crie um evento para atrair mais aventureiros." }), { skeleton: 2 });
    const open = async (ev) => { await ready; if (!locations.length) return toast("Cadastre um local antes de criar eventos.", "error"); eventModal(ev, locations, sports, load); };
    $("#new-ev", view).addEventListener("click", () => open(null));
    body.addEventListener("click", (e) => { const id = e.target.dataset?.edit; if (id) open(items.find((x) => x.id === Number(id))); });
    await load();
}

/* ---------------- Avaliações ---------------- */
export async function renderAvaliacoes({ view, query }) {
    const body = shell(view, "/empresa/avaliacoes", "AVALIAÇÕES");
    const page = Number(query.page || 1);
    await loadInto(body, () => api.get("/company/reviews", { page, per_page: 20 }), ({ items, meta }) => items.length
        ? html`<div class="stack">${items.map((r) => html`<article class="list-item"><div class="grow"><h3>${r.location.name} ${stars(r.rating)}</h3><p>${r.comment || html`<span class="muted">Sem comentário.</span>`}</p><p class="small muted">${r.user.name}</p></div></article>`)}</div>${pager(meta, (p) => `#/empresa/avaliacoes${qs({ page: p })}`)}`
        : emptyState({ icon: "⭐", title: "Nenhuma avaliação ainda", text: "As avaliações aparecem após clientes concluírem experiências." }), { skeleton: 2 });
}
