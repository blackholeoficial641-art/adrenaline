import { api, ApiError } from "../api.js";
import { auth, isUser } from "../auth.js";
import { eventRow, locationCard } from "../components/cards.js";
import { createMap } from "../components/map.js";
import { geocodeAddress } from "../geocoding.js";
import { bindPaymentMethodChoices, PAYMENT_METHOD_KEY, paymentMethodChoices } from "../components/payment-methods.js";
import { bindStarInput, emptyState, field, formData, loadInto, media, pager, showFormError, starInput, stars, submitting, toast } from "../components/ui.js";
import { navigate } from "../router.js";
import { $, $$, WEEKDAYS, esc, html, money, mount, qs, todayISO } from "../utils.js";

export const filtersForm = (q, sports, cats) => html`<form class="filters catalog-filters" id="filters" role="search" aria-label="Filtrar locais e atividades">
    <div class="filter-grid">
        ${field({ name: "q", label: "Buscar", value: q.q || "", attrs: 'placeholder="Local, bairro, cidade ou esporte"' })}
        ${field({ name: "city", label: "Cidade", value: q.city || "", attrs: 'placeholder="Ex.: Campinas"' })}
        ${field({ name: "sport", label: "Esporte", as: "select", value: q.sport || "", options: [["", "Todos"], ...sports.map((s) => [s.id, s.name])] })}
        ${field({ name: "category", label: "Categoria", as: "select", value: q.category || "", options: [["", "Todas"], ...cats.map((c) => [c.id, c.name])] })}
        ${field({ name: "date", label: "Data disponível", type: "date", value: q.date || "", attrs: `min="${todayISO()}"` })}
        ${field({ name: "time", label: "Horário", type: "time", value: q.time || "", hint: "Use junto com uma data." })}
        ${field({ name: "party_size", label: "Pessoas", type: "number", value: q.party_size || "1", attrs: 'min="1" max="50"' })}
    </div>
    <details class="advanced-filters"><summary>Mais filtros: distância, preço, nível, duração, público e estrutura</summary><div class="filter-grid advanced-filter-grid">
        ${field({ name: "origin_lat", label: "Latitude de origem", type: "number", value: q.origin_lat || "", attrs: 'step="any" min="-90" max="90"' })}
        ${field({ name: "origin_lng", label: "Longitude de origem", type: "number", value: q.origin_lng || "", attrs: 'step="any" min="-180" max="180"' })}
        ${field({ name: "radius_km", label: "Distância máxima", as: "select", value: q.radius_km || "", options: [["", "Sem limite"], ["5", "Até 5 km"], ["10", "Até 10 km"], ["25", "Até 25 km"], ["50", "Até 50 km"], ["100", "Até 100 km"]] })}
        <div class="field"><span class="label">Localização atual</span><button class="btn-ghost sm" type="button" id="use-location">Usar minha localização</button><span class="small muted">O navegador pedirá autorização.</span></div>
        ${field({ name: "min_price", label: "Preço mínimo (R$)", type: "number", value: q.min_price || "", attrs: 'min="0" step="10"' })}
        ${field({ name: "max_price", label: "Preço máximo (R$)", type: "number", value: q.max_price || "", attrs: 'min="0" step="10"' })}
        ${field({ name: "min_rating", label: "Nota mínima", as: "select", value: q.min_rating || "", options: [["", "Qualquer nota"], ["3", "3+ estrelas"], ["4", "4+ estrelas"], ["4.5", "4,5+ estrelas"]] })}
        ${field({ name: "difficulty", label: "Nível", as: "select", value: q.difficulty || "", options: [["", "Qualquer nível"], ["easy", "Iniciante"], ["medium", "Intermediário"], ["hard", "Avançado"]] })}
        ${field({ name: "experience_type", label: "Tipo de experiência", as: "select", value: q.experience_type || "", options: [["", "Qualquer tipo"], ["LESSON", "Aula ou treinamento"], ["SPACE_RENTAL", "Aluguel de espaço"], ["EQUIPMENT_RENTAL", "Aluguel de equipamento"], ["TICKET", "Ingresso"], ["GUIDED_TOUR", "Passeio guiado"], ["RIDE", "Passeio"], ["ACTIVITY", "Atividade"]] })}
        ${field({ name: "booking_mode", label: "Reserva por", as: "select", value: q.booking_mode || "", options: [["", "Qualquer modalidade"], ["PERSON", "Pessoa"], ["GROUP", "Turma ou grupo"], ["HOUR", "Hora"], ["TICKET", "Ingresso"], ["EQUIPMENT", "Equipamento"]] })}
        ${field({ name: "audience", label: "Público", as: "select", value: q.audience || "", options: [["", "Todos os públicos"], ["CHILDREN", "Infantil"], ["ADULTS", "Adulto"], ["FAMILY", "Família"], ["GROUPS", "Grupos"]] })}
        ${field({ name: "age", label: "Idade do participante", type: "number", value: q.age || "", attrs: 'min="0" max="120"' })}
        ${field({ name: "min_duration", label: "Duração mínima (min)", type: "number", value: q.min_duration || "", attrs: 'min="15" step="15"' })}
        ${field({ name: "max_duration", label: "Duração máxima (min)", type: "number", value: q.max_duration || "", attrs: 'min="15" step="15"' })}
        ${field({ name: "accessible", label: "Acessibilidade", as: "select", value: q.accessible || "", options: [["", "Qualquer estrutura"], ["1", "Com informação de acessibilidade"]] })}
        ${field({ name: "safety_info", label: "Segurança", as: "select", value: q.safety_info || "", options: [["", "Qualquer informação"], ["1", "Com orientações de segurança"]] })}
        ${field({ name: "equipment_included", label: "Equipamento", as: "select", value: q.equipment_included || "", options: [["", "Qualquer condição"], ["1", "Incluído"]] })}
        ${field({ name: "payment_method", label: "Forma de pagamento", as: "select", value: q.payment_method || "", options: [["", "Qualquer opção"], ["PIX", "Pix"], ["BOLETO", "Boleto"], ["CARD", "Cartão"]] })}
        ${field({ name: "sort", label: "Ordenar por", as: "select", value: q.sort || "relevance", options: [["relevance", "Relevância"], ["rating", "Melhor avaliados"], ["price_asc", "Menor preço"], ["price_desc", "Maior preço"], ["newest", "Mais recentes"]] })}
    </div></details>
    <div class="filter-actions"><button class="btn-primary sm" type="submit">Aplicar filtros</button><a class="btn-ghost" href="#/locais">Limpar filtros</a></div></form>`;

export function bindFilters(view, base) {
    const form = $("#filters", view);
    $("#use-location", form)?.addEventListener("click", () => {
        if (!navigator.geolocation) return toast("Este navegador não oferece localização.", "error");
        navigator.geolocation.getCurrentPosition(({ coords }) => {
            form.elements.origin_lat.value = coords.latitude.toFixed(3);
            form.elements.origin_lng.value = coords.longitude.toFixed(3);
            toast("Localização preenchida. Escolha um raio e aplique os filtros.", "success");
        }, () => toast("Não foi possível obter sua localização. Confira a permissão do navegador.", "error"), { timeout: 10000, maximumAge: 60000 });
    });
    form.addEventListener("submit", (e) => {
        e.preventDefault();
        navigate(base + qs(formData(e.target)));
    });
}

export async function renderList({ view, query }) {
    mount(view, html`<section class="page"><div class="page-head row between"><div><p class="subtitle">LOCAIS</p><h1>ONDE VIVER A <span>AVENTURA</span></h1>
        <p>Escolas, parques e operadores de esportes radicais para você reservar.</p></div>
        <a class="btn-secondary" href="#/mapa${qs({ sport: query.sport, category: query.category, q: query.q })}">🗺️ Ver no mapa</a></div>
        <div id="filters-wrap"></div><div id="loc-list" aria-live="polite"></div></section>`);
    const [sports, cats] = await Promise.all([api.get("/sports", { per_page: 400 }).then((r) => r.items).catch(() => []), api.get("/categories").then((r) => r.items).catch(() => [])]);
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
    const [sports, cats] = await Promise.all([api.get("/sports", { per_page: 400 }).then((r) => r.items).catch(() => []), api.get("/categories").then((r) => r.items).catch(() => [])]);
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
const EXPERIENCE_LABELS = { ACTIVITY: "Atividade", LESSON: "Aula ou treinamento", SPACE_RENTAL: "Aluguel de espaço", EQUIPMENT_RENTAL: "Aluguel de equipamento", TICKET: "Ingresso", GUIDED_TOUR: "Passeio guiado", RIDE: "Passeio" };
const BOOKING_LABELS = { PERSON: "Por pessoa", GROUP: "Por turma ou grupo", HOUR: "Por hora", TICKET: "Por ingresso", EQUIPMENT: "Por equipamento" };
const AUDIENCE_LABELS = { ALL: "Todos os públicos", CHILDREN: "Infantil", ADULTS: "Adulto", FAMILY: "Família", GROUPS: "Grupos" };
const hasCoordinates = (location) => location.latitude !== null && location.latitude !== undefined && location.latitude !== ""
    && location.longitude !== null && location.longitude !== undefined && location.longitude !== ""
    && Number.isFinite(Number(location.latitude)) && Number.isFinite(Number(location.longitude))
    && !(Number(location.latitude) === 0 && Number(location.longitude) === 0);
const formatLocationAddress = (location) => [
    location.address,
    [location.city, location.state].filter(Boolean).join("/"),
].filter(Boolean).join(" — ");

async function copyText(text) {
    if (navigator.clipboard?.writeText) {
        try { await navigator.clipboard.writeText(text); return; } catch { /* Try the older browser fallback. */ }
    }
    const input = document.createElement("textarea");
    input.value = text;
    input.setAttribute("readonly", "");
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.appendChild(input);
    input.select();
    const copied = document.execCommand("copy");
    input.remove();
    if (!copied) throw new Error("Não foi possível copiar. Selecione e copie o endereço manualmente.");
}

export async function renderDetail({ view, params }) {
    mount(view, html`<section class="page"><div id="loc-root"><div class="skeleton" style="height:420px"></div></div></section>`);
    const root = $("#loc-root", view);
    let loc;
    try { loc = await api.get(`/locations/${params.id}`); }
    catch (e) { return mount(root, emptyState({ icon: e.status === 404 ? "🧭" : "⚠️", title: e.status === 404 ? "Local não encontrado" : "Erro ao carregar", text: e.message, action: html`<a class="btn-primary sm" href="#/locais">Ver locais</a>` })); }
    document.title = `${loc.name} | Adrenaline`;
    const fullAddress = formatLocationAddress(loc);
    const googleMapsUrl = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(fullAddress);
    const wazeUrl = "https://waze.com/ul?q=" + encodeURIComponent(fullAddress) + "&navigate=yes";
    const coordinatesAvailable = hasCoordinates(loc);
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
            <section><h2>Detalhes e requisitos</h2><div class="facts">
                <div class="fact"><b>Experiência</b>${EXPERIENCE_LABELS[loc.experience_type] || "Atividade"}</div>
                <div class="fact"><b>Reserva</b>${BOOKING_LABELS[loc.booking_mode] || "Por pessoa"}</div>
                <div class="fact"><b>Duração</b>${loc.duration_minutes ? `${loc.duration_minutes} min` : "Não informada"}</div>
                <div class="fact"><b>Público</b>${AUDIENCE_LABELS[loc.audience] || "Não informado"}</div>
                <div class="fact"><b>Idade</b>${loc.age_min !== null || loc.age_max !== null ? `${loc.age_min ?? "Sem mínimo"}–${loc.age_max ?? "Sem máximo"} anos` : "Não informada"}</div>
                <div class="fact"><b>Equipamento</b>${loc.equipment_included ? "Incluído (informado pelo local)" : "Consulte o local"}</div>
            </div>
            ${loc.accessibility_notes ? html`<p style="margin-top:14px"><strong>Acessibilidade informada:</strong> ${loc.accessibility_notes}</p>` : html`<p class="small muted" style="margin-top:14px">Acessibilidade ainda não informada.</p>`}
            ${loc.safety_notes ? html`<p style="margin-top:10px"><strong>Segurança e requisitos informados:</strong> ${loc.safety_notes}</p>` : html`<p class="small muted" style="margin-top:10px">Confirme os requisitos e orientações de segurança com o local antes de participar.</p>`}</section>
            <section><h2>Localização</h2><p>${fullAddress}</p>
                <div class="map-box" id="loc-map" role="region" aria-label="Mapa de ${loc.name}" style="height:300px;margin-top:12px"></div>
                <p class="small muted" id="loc-map-status" role="status" aria-live="polite">${coordinatesAvailable ? "Mapa centralizado nas coordenadas cadastradas." : "Localizando o endereço…"}</p>
                <div class="map-actions" aria-label="Ações para este endereço">
                    <a class="btn-secondary sm" target="_blank" rel="noopener noreferrer" href="${googleMapsUrl}">Abrir no Google Maps</a>
                    <a class="btn-secondary sm" target="_blank" rel="noopener noreferrer" href="${wazeUrl}">Abrir no Waze</a>
                    <button class="btn-secondary sm" type="button" id="copy-location-address">Copiar endereço</button>
                    <span class="small muted" id="copy-address-status" role="status" aria-live="polite"></span>
                </div></section>
            <section><h2>Preço e horários</h2><div class="facts">
                <div class="fact"><b>Valor informado</b><span class="price">${loc.price_note || (loc.avg_price !== null && loc.avg_price !== undefined ? `${money(loc.avg_price)} por pessoa` : "Consulte o operador")}</span></div>
                <div class="fact"><b>Horários por dia</b><div class="weekly-hours-public">${loc.weekly_hours ? Object.entries(WEEKDAYS).filter(([day]) => loc.weekly_hours[day]).map(([day, label]) => html`<span>${label}: ${loc.weekly_hours[day].opening_time} – ${loc.weekly_hours[day].closing_time}</span>`) : loc.opening_time && loc.closing_time ? `${loc.opening_time} – ${loc.closing_time}` : "Não informado"}</div></div>
                <div class="fact"><b>Dias</b>${loc.open_days?.length ? DAYS(loc.open_days) : "Não informado"}</div>
                ${loc.accepts_reservations ? html`<div class="fact"><b>Capacidade</b>${loc.capacity} por horário</div>` : html`<div class="fact"><b>Reserva online</b>Indisponível neste cadastro</div>`}</div></section>
            <section><h2>Eventos</h2><div id="loc-events"></div></section>
            <section><h2>Avaliações</h2><div id="review-form"></div><div id="loc-reviews"></div></section>
        </div>
        <aside class="booking panel" aria-labelledby="book-h"><h2 id="book-h">Reservar</h2><div id="booking"></div></aside></div>`);

    const mapPromise = (async () => {
        let mappedLocation = loc;
        if (!coordinatesAvailable) {
            const status = $("#loc-map-status", view);
            try {
                const savedPostalCode = String(loc.address || "").match(/CEP\s*:?\s*(\d{5}-?\d{3})\s*$/i)?.[1] || "";
                const street = String(loc.address || "").replace(/,?\s*CEP\s*:?\s*\d{5}-?\d{3}\s*$/i, "").trim();
                const result = await geocodeAddress({ street, city: loc.city, state: loc.state, postalCode: savedPostalCode });
                mappedLocation = { ...loc, latitude: result.latitude, longitude: result.longitude };
                status.textContent = result.precision === "address"
                    ? "Mapa localizado pelo endereço informado."
                    : "Endereço exato não encontrado; mapa aproximado pela cidade e UF.";
            } catch (error) {
                status.textContent = error.message;
                return { destroy() {} };
            }
        }
        return createMap($("#loc-map", view), [mappedLocation], { single: true });
    })();
    const copyButton = $("#copy-location-address", view);
    copyButton?.addEventListener("click", async () => {
        try {
            await copyText(fullAddress);
            copyButton.textContent = "Copiado!";
            $("#copy-address-status", view).textContent = "Endereço copiado para a área de transferência.";
            window.setTimeout(() => {
                if (copyButton.isConnected) copyButton.textContent = "Copiar endereço";
                const status = $("#copy-address-status", view);
                if (status) status.textContent = "";
            }, 1800);
        } catch (error) { toast(error.message, "error"); }
    });
    loadInto($("#loc-events", view), () => api.get("/events", { location: loc.id, per_page: 5 }),
        ({ items }) => items.length ? html`<div class="event-list">${items.map(eventRow)}</div>` : emptyState({ icon: "📅", title: "Nenhum evento agendado neste local" }), { skeleton: 1 });
    const loadReviews = () => loadInto($("#loc-reviews", view), () => api.get(`/locations/${loc.id}/reviews`, { per_page: 20 }),
        ({ items }) => items.length ? html`${items.map((r) => html`<article class="review"><header><strong>${r.user.name}</strong><span>${stars(r.rating)}</span></header><p class="muted">${r.comment || ""}</p></article>`)}`
            : emptyState({ icon: "💬", title: "Ainda não há avaliações", text: "Reserve e seja o primeiro a avaliar." }), { skeleton: 1 });
    loadReviews();
    setupReviewForm(view, loc, loadReviews);
    const bookingCleanup = setupBooking(view, loc);
    const map = await mapPromise;
    return () => { map.destroy(); bookingCleanup?.(); };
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
    const savedMethod = sessionStorage.getItem(PAYMENT_METHOD_KEY);
    const state = { time: null, available: 0, request: 0, slots: [], timer: null, paymentMethod: ["PIX", "BOLETO", "VISA", "MASTERCARD"].includes(savedMethod) ? savedMethod : "" };
    if (!loc.accepts_reservations) { mount(el, html`<p class="muted">Este local não está aceitando reservas online no momento.</p>`); return; }
    if (auth.user && !isUser()) { mount(el, html`<p class="muted">Contas de empresa não podem fazer reservas.</p>`); return; }
    mount(el, html`<form id="book-form" novalidate>
        ${field({ name: "date", label: "Data", type: "date", required: true, value: "", attrs: `min="${todayISO()}"` })}
        <div class="field" data-field="time"><span class="label" style="font-weight:700;font-size:14px;display:block;margin-bottom:7px" id="slots-l">Horário</span><div class="slots" id="slots" role="group" aria-labelledby="slots-l" aria-live="polite"><span class="muted small">Escolha uma data.</span></div><p class="slot-feedback small muted" id="slot-feedback" role="status" aria-live="polite">Os horários disponíveis aparecerão aqui.</p></div>
        ${field({ name: "party_size", label: "Pessoas", type: "number", value: "1", required: true, attrs: 'min="1" max="50"' })}
        <div class="field"><span class="label" style="font-weight:700;font-size:14px;display:block;margin-bottom:7px">Forma de pagamento</span>${paymentMethodChoices(state.paymentMethod)}</div>
        <div class="total-line"><span>Total</span><span id="total">${money(loc.avg_price)}</span></div>
        <p class="small muted">Escolha a data, o horário, a quantidade de participantes e a forma de pagamento.</p>
        <button class="btn-primary" style="width:100%" id="booking-continue" type="submit" disabled>Escolha um horário</button>
        <p class="small muted" style="margin-top:10px">Cancelamento gratuito até 24h antes do horário.</p></form>`);
    const form = $("#book-form", el), slotsEl = $("#slots", el), party = form.elements.party_size;
    const feedback = $("#slot-feedback", el), continueButton = $("#booking-continue", el);
    const refreshContinue = (emptyLabel = "Escolha um horário") => {
        const slotSelected = Boolean(state.time);
        continueButton.disabled = !(slotSelected && state.paymentMethod);
        continueButton.textContent = !slotSelected ? emptyLabel : state.paymentMethod ? "Comprar" : "Escolha a forma de pagamento";
    };
    bindPaymentMethodChoices(form, (method) => { state.paymentMethod = method; sessionStorage.setItem(PAYMENT_METHOD_KEY, method); refreshContinue(); });
    const total = () => { $("#total", el).textContent = money((loc.avg_price || 0) * (Number(party.value) || 0)); };
    const updateSlotsForParty = () => {
        const partySize = Math.max(1, Number(party.value) || 1);
        $$(".slot", slotsEl).forEach((button) => {
            const hasCapacity = Number(button.dataset.av) >= partySize;
            button.disabled = !hasCapacity;
            if (!hasCapacity && button.getAttribute("aria-pressed") === "true") {
                button.setAttribute("aria-pressed", "false"); state.time = null; state.available = 0;
                feedback.textContent = "Esse horário não tem vagas suficientes para essa quantidade de pessoas.";
                refreshContinue("Escolha outro horário");
            }
        });
        refreshContinue();
    };
    party.addEventListener("input", () => { total(); updateSlotsForParty(); });

    async function loadSlots({ preserveSelection = false } = {}) {
        const date = form.elements.date.value;
        const oldTime = preserveSelection ? state.time : null;
        const request = ++state.request;
        state.time = null; state.available = 0; continueButton.disabled = true;
        continueButton.textContent = "Carregando horários";
        if (!date) { state.slots = []; mount(slotsEl, html`<span class="muted small">Escolha uma data.</span>`); feedback.textContent = "Os horários disponíveis aparecerão aqui."; continueButton.textContent = "Escolha uma data"; return; }
        mount(slotsEl, html`<span class="muted small">Carregando horários…</span>`);
        feedback.textContent = "Atualizando disponibilidade…";
        party.max = "50";
        try {
            const { slots } = await api.get(`/locations/${loc.id}/availability`, { date });
            if (request !== state.request || !form.isConnected) return;
            state.slots = slots;
            if (!slots.length) {
                mount(slotsEl, html`<span class="muted small">Fechado neste dia.</span>`);
                feedback.textContent = "Não há horários disponíveis nesta data.";
                continueButton.textContent = "Sem horários disponíveis";
                return;
            }
            const partySize = Math.max(1, Number(party.value) || 1);
            const selected = oldTime ? slots.find((slot) => slot.time === oldTime && slot.available >= partySize) : null;
            state.time = selected?.time || null; state.available = selected?.available || 0;
            mount(slotsEl, html`${slots.map((s) => {
                const enough = s.available >= partySize;
                const label = s.available < 1 ? "esgotado" : `${s.available} ${s.available === 1 ? "vaga" : "vagas"}`;
                return html`<button type="button" class="slot" data-time="${s.time}" data-av="${s.available}" aria-pressed="${selected?.time === s.time}" ${enough ? "" : "disabled"}>${s.time}<small>${label}</small></button>`;
            })}`);
            const availableCount = slots.filter((slot) => slot.available >= partySize).length;
            if (!availableCount) feedback.textContent = "Todos os horários estão esgotados para essa quantidade de pessoas.";
            else if (selected) feedback.textContent = `Horário ${selected.time} selecionado · ${selected.available} vagas restantes.`;
            else feedback.textContent = `${availableCount} horário(s) disponível(is). Selecione um para continuar.`;
            refreshContinue(selected ? "Escolha um horário" : availableCount ? "Escolha um horário" : "Sem horários disponíveis");
            if (selected) party.max = Math.min(50, selected.available);
        } catch (e) {
            if (request !== state.request) return;
            mount(slotsEl, html`<span class="muted small" role="alert">${e.message}</span>`);
            feedback.textContent = "Não foi possível atualizar os horários.";
            continueButton.textContent = "Tente novamente";
        }
    }
    form.elements.date.addEventListener("change", () => loadSlots());
    slotsEl.addEventListener("click", (e) => {
        const b = e.target.closest(".slot");
        if (!b || b.disabled) return;
        $$(".slot", slotsEl).forEach((s) => s.setAttribute("aria-pressed", String(s === b)));
        state.time = b.dataset.time; state.available = Number(b.dataset.av);
        party.max = Math.min(50, state.available);
        if (Number(party.value) > state.available) { party.value = state.available; total(); }
        feedback.textContent = `Horário ${state.time} selecionado · ${state.available} vagas restantes.`;
        refreshContinue();
    });
    const refreshIfSelectedDate = () => {
        if (!form.isConnected || !form.elements.date.value) return;
        loadSlots({ preserveSelection: true });
    };
    state.timer = setInterval(refreshIfSelectedDate, 20000);
    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const d = formData(form);
        // Leia o valor diretamente do input date: alguns navegadores/locales exibem
        // a data em DD/MM/AAAA, mas o valor interno continua sendo AAAA-MM-DD.
        const selectedDate = form.querySelector('input[name="date"]')?.value || "";
        const selectedTime = state.time || slotsEl.querySelector('.slot[aria-pressed="true"]')?.dataset.time || "";
        if (!selectedDate) return showFormError(form, new ApiError(422, "validation_error", "", { date: "Escolha uma data válida." }));
        if (!selectedTime) return showFormError(form, new ApiError(422, "validation_error", "", { time: "Escolha um dos horários disponíveis." }));
        if (!state.paymentMethod) return toast("Escolha uma forma de pagamento para continuar.", "error");
        const pending = { type: "reservation", payload: {
            location_id: loc.id, date: selectedDate, time: selectedTime, party_size: Number(d.party_size), payment_method: state.paymentMethod,
        } };
        sessionStorage.setItem("adrenaline-demo-checkout", JSON.stringify(pending));
        sessionStorage.setItem(PAYMENT_METHOD_KEY, state.paymentMethod);
        if (!auth.user) return navigate("/login?next=%2Fpagamento%2Frevisao");
        if (!isUser()) return toast("Apenas contas de usuário podem reservar.", "error");
        navigate("/pagamento/revisao");
    });
    return () => { clearInterval(state.timer); state.request += 1; };
}
