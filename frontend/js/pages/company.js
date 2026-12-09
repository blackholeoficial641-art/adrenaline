import { api } from "../api.js";
import { API_BASE } from "../config.js";
import { statusBadge } from "../components/cards.js";
import { confirmDialog, emptyState, errorState, field, formData, loading, loadInto, openModal, pager, showFormError, stars, submitting, toast } from "../components/ui.js";
import { geocodeAddress } from "../geocoding.js";
import { $, $$, RES_STATUS, WEEKDAYS, fmtDateTime, html, money, mount, qs } from "../utils.js";

const TABS = [["/empresa", "Visão geral"], ["/empresa/local", "Meus locais"], ["/empresa/reservas", "Reservas"], ["/empresa/assistente", "Assistente"], ["/empresa/eventos", "Eventos"], ["/empresa/avaliacoes", "Avaliações"]];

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
        ${d.company.verification_status === "DEMO_VERIFIED" ? html`<div class="verification-box verified"><strong>✅ Empresa verificada para demonstração</strong><p class="small">Esta marca é fictícia e não representa uma verificação oficial de identidade.</p></div>`
            : html`<div class="verification-box"><h2>Validação demonstrativa da empresa</h2>
                <p>Em um serviço real, a identidade seria validada por um fluxo seguro. Nesta versão de TCC, use apenas dados fictícios: o CPF e o arquivo abaixo ficam somente no navegador e <strong>não são enviados nem salvos</strong>.</p>
                <div class="form-grid">${field({ name: "demo_cpf", label: "CPF fictício do responsável", attrs: 'inputmode="numeric" maxlength="14" placeholder="000.000.000-00"', hint: "Não use um CPF real." })}
                    <div class="field"><label for="demo-doc">Documento fictício (não enviado)</label><input id="demo-doc" type="file" accept=".pdf,image/*"><p class="hint">Não selecione arquivos pessoais reais. Este protótipo não envia documentos.</p></div></div>
                <label class="chip"><input type="checkbox" id="fake-data-only"> Confirmo que estou usando somente dados fictícios</label>
                <button class="btn-primary sm" type="button" id="verify-demo" style="margin-top:14px">Simular verificação</button></div>`}
        <div class="row between" style="margin:30px 0 14px"><h2>Reservas recentes</h2><a class="btn-ghost" href="#/empresa/reservas">Ver todas →</a></div>
        ${d.recent_reservations.length ? html`<div class="stack">${d.recent_reservations.map(resItem)}</div>` : emptyState({ icon: "🎟️", title: "Ainda não há reservas", text: "Quando alguém reservar, aparecerá aqui." })}`, { skeleton: 3 });
    $("#verify-demo", view)?.addEventListener("click", async (event) => {
        if (!$("#fake-data-only", view)?.checked) return toast("Confirme o uso exclusivo de dados fictícios.", "error");
        try {
            await submitting(event.currentTarget, () => api.post("/company/verification/demo", { demo_only: true }));
            toast("Verificação demonstrativa concluída.", "success");
            renderDashboard({ view });
        } catch (error) { toast(error.message, "error"); }
    });
    const demoConfirmation = $("#fake-data-only", view);
    const demoConfirmationChip = demoConfirmation?.closest(".chip");
    const demoVerifyButton = $("#verify-demo", view);
    const syncDemoConfirmation = () => {
        const confirmed = Boolean(demoConfirmation?.checked);
        demoConfirmationChip?.classList.toggle("on", confirmed);
        if (demoVerifyButton) demoVerifyButton.disabled = !confirmed;
    };
    demoConfirmation?.addEventListener("change", syncDemoConfirmation);
    syncDemoConfirmation();
}

const resItem = (r, actions = "") => html`<article class="list-item"><div class="grow"><h3>${r.event ? r.event.name : r.location.name} ${statusBadge(r.status, RES_STATUS)}</h3>
    <p class="muted small">${fmtDateTime(r.starts_at)} · ${r.party_size} pessoa(s) · ${money(r.total_price)} · ${r.user.name} (${r.user.email}) · ${r.code}</p>
    ${r.payment_method ? html`<p class="small muted">Pagamento: ${r.payment_method === "CARD" ? "cartão" : r.payment_method === "BOLETO" ? "boleto" : "Pix"} · ${r.payment_status === "SIMULATED_APPROVED" ? "aprovado" : r.payment_status || "aprovado"}${r.platform_fee > 0 ? ` · comissão Flowstate: ${money(r.platform_fee)}` : ""}</p>` : ""}</div>${actions}</article>`;

/* ---------------- Locais ---------------- */
function locationModal(loc, sports, done) {
    const mine = new Set((loc?.sports || []).map((s) => s.id));
    const days = new Set(loc?.open_days || [1, 2, 3, 4, 5, 6, 7]);
    const storedAddress = loc?.address || "";
    const savedPostalCode = storedAddress.match(/CEP\s*:?\s*(\d{5}-?\d{3})\s*$/i)?.[1] || "";
    const streetAddress = storedAddress.replace(/,?\s*CEP\s*:?\s*\d{5}-?\d{3}\s*$/i, "").trim();
    const hoursForDay = (n) => loc?.weekly_hours?.[n] || { opening_time: loc?.opening_time || "08:00", closing_time: loc?.closing_time || "18:00" };
    let savedPhotos = (loc?.photos || []).map((photo) => ({ url: photo.url, alt: photo.alt || "" }));
    let pendingPhotos = [];
    openModal({ wide: true, title: loc ? "Editar local" : "Novo local", body: html`<form id="loc-form" novalidate>
        <div class="form-grid">${field({ name: "name", label: "Nome", value: loc?.name || "", required: true })}${field({ name: "avg_price", label: "Preço médio por pessoa (R$)", type: "number", value: loc?.avg_price ?? 0, attrs: 'min="0" step="0.01"' })}</div>
        ${field({ name: "description", label: "Descrição", as: "textarea", value: loc?.description || "" })}
        ${field({ name: "address", label: "Endereço (rua e número)", value: streetAddress, required: true })}
        <div class="form-grid">${field({ name: "city", label: "Cidade", value: loc?.city || "", required: true })}${field({ name: "state", label: "UF", value: loc?.state || "", required: true, attrs: 'maxlength="2"' })}
        ${field({ name: "postal_code", label: "CEP", value: savedPostalCode, attrs: 'inputmode="numeric" autocomplete="postal-code" placeholder="00000-000"' })}</div>
        <div class="geocode-row"><button class="btn-secondary sm" type="button" id="geocode-location">Localizar endereço</button><span class="small muted" id="geocode-status" role="status" aria-live="polite">Preencha o endereço, a cidade e a UF para buscar as coordenadas.</span></div>
        <div class="form-grid">${field({ name: "latitude", label: "Latitude", type: "number", value: loc?.latitude ?? "", required: true, attrs: 'step="any" min="-90" max="90"', hint: "Ex.: -23.5505" })}${field({ name: "longitude", label: "Longitude", type: "number", value: loc?.longitude ?? "", required: true, attrs: 'step="any" min="-180" max="180"', hint: "Ex.: -46.6333" })}
        ${field({ name: "capacity", label: "Vagas por horário", type: "number", value: loc?.capacity ?? 10, required: true, attrs: 'min="1"' })}${field({ name: "slot_minutes", label: "Duração do horário (min)", type: "number", value: loc?.slot_minutes ?? 60, attrs: 'min="15" step="15"' })}</div>
        <h3>Detalhes da experiência</h3><div class="form-grid">
        ${field({ name: "experience_type", label: "Tipo de experiência", as: "select", value: loc?.experience_type || "ACTIVITY", options: [["ACTIVITY", "Atividade"], ["LESSON", "Aula ou treinamento"], ["SPACE_RENTAL", "Aluguel de espaço"], ["EQUIPMENT_RENTAL", "Aluguel de equipamento"], ["TICKET", "Ingresso"], ["GUIDED_TOUR", "Passeio guiado"], ["RIDE", "Passeio"]] })}
        ${field({ name: "booking_mode", label: "Reserva por", as: "select", value: loc?.booking_mode || "PERSON", options: [["PERSON", "Pessoa"], ["GROUP", "Turma ou grupo"], ["HOUR", "Hora"], ["TICKET", "Ingresso"], ["EQUIPMENT", "Equipamento"]] })}
        ${field({ name: "duration_minutes", label: "Duração aproximada (minutos)", type: "number", value: loc?.duration_minutes ?? "", attrs: 'min="15" max="1440" step="15"' })}
        ${field({ name: "audience", label: "Público", as: "select", value: loc?.audience || "ALL", options: [["ALL", "Todos os públicos"], ["CHILDREN", "Infantil"], ["ADULTS", "Adulto"], ["FAMILY", "Família"], ["GROUPS", "Grupos"]] })}
        ${field({ name: "age_min", label: "Idade mínima", type: "number", value: loc?.age_min ?? "", attrs: 'min="0" max="100"' })}
        ${field({ name: "age_max", label: "Idade máxima", type: "number", value: loc?.age_max ?? "", attrs: 'min="0" max="100"' })}</div>
        ${field({ name: "accessibility_notes", label: "Acessibilidade (informações confirmadas)", as: "textarea", value: loc?.accessibility_notes || "", hint: "Descreva recursos disponíveis; não marque recursos que o local não confirmou." })}
        ${field({ name: "safety_notes", label: "Segurança e requisitos", as: "textarea", value: loc?.safety_notes || "", hint: "Equipamentos, instrução, idade, saúde e cuidados que a empresa confirmou." })}
        <label class="chip ${loc?.equipment_included ? "on" : ""}"><input type="checkbox" name="equipment_included" ${loc?.equipment_included ? "checked" : ""}> Equipamento incluído (informação da empresa)</label>
        <fieldset class="field" data-field="open_days" style="border:0;padding:0"><legend>Dias de funcionamento</legend><p class="hint">Os dias selecionados ficam destacados. Ative um dia para definir o horário dele.</p><div class="checks">${Object.entries(WEEKDAYS).map(([n, l]) => html`<label class="chip ${days.has(Number(n)) ? "on" : ""}"><input type="checkbox" name="open_days" value="${n}" ${days.has(Number(n)) ? "checked" : ""}> ${l}</label>`)}</div>
            <div class="weekly-hours" id="weekly-hours">${Object.entries(WEEKDAYS).map(([n, l]) => { const h = hoursForDay(n); const active = days.has(Number(n)); return html`<div class="weekly-hours-row" data-schedule-day="${n}" ${active ? "" : "hidden"}><strong>${l}</strong>${field({ name: `opening_time_${n}`, label: "Abre às", type: "time", value: h.opening_time, required: active })}${field({ name: `closing_time_${n}`, label: "Fecha às", type: "time", value: h.closing_time, required: active })}</div>`; })}</div>
        </fieldset>
        <fieldset class="field" data-field="sport_ids" style="border:0;padding:0"><legend>Esportes oferecidos</legend><div class="checks">${sports.map((s) => html`<label class="chip ${mine.has(s.id) ? "on" : ""}"><input type="checkbox" name="sport_ids" value="${s.id}" ${mine.has(s.id) ? "checked" : ""}> ${s.name}</label>`)}</div></fieldset>
        <div class="field"><label for="location-photos">Fotos do local</label><input id="location-photos" type="file" accept="image/jpeg,image/png,image/webp" multiple aria-describedby="location-photos-help location-photos-status"><p class="hint" id="location-photos-help">Escolha até 8 imagens JPG, PNG ou WebP, com no máximo 5 MB cada.</p><p class="hint" id="location-photos-status" role="status" aria-live="polite"></p><div class="photo-upload-grid" id="location-photo-preview"></div></div>
        ${loc ? "" : html`<div class="demo-notice"><strong>Taxa demonstrativa por local: R$ 19,90.</strong><br>Escolha uma forma para registrar a simulação; nenhum dinheiro será cobrado.</div>${field({ name: "listing_fee_method", label: "Pagamento simulado da taxa", as: "select", options: [["PIX", "Pix simulado"], ["CARD", "Cartão simulado"]] })}`}
        <label class="chip ${loc?.accepts_reservations === false ? "" : "on"}"><input type="checkbox" name="accepts_reservations" ${loc?.accepts_reservations === false ? "" : "checked"}> Aceita reservas online</label>
        ${loc ? html` <label class="chip ${loc.is_active ? "on" : ""}"><input type="checkbox" name="is_active" ${loc.is_active ? "checked" : ""}> Local ativo (visível ao público)</label>` : ""}
        <div class="modal-actions"><button class="btn-primary sm" type="submit">${loc ? "Salvar alterações" : "Criar local"}</button></div></form>`,
        onMount: (m, close) => {
            $$(".chip input", m).forEach((i) => i.addEventListener("change", () => {
                i.closest(".chip").classList.toggle("on", i.checked);
                if (i.name === "open_days") {
                    const row = $(`[data-schedule-day="${i.value}"]`, m);
                    if (row) { row.hidden = !i.checked; row.querySelectorAll("input").forEach((input) => { input.required = i.checked; }); }
                }
            }));
            const f = $("#loc-form", m);
            const fileInput = $("#location-photos", m);
            const photoPreview = $("#location-photo-preview", m);
            const photoStatus = $("#location-photos-status", m);
            const renderPhotoPreview = () => {
                photoPreview.replaceChildren();
                const appendTile = (src, alt, removeLabel, onRemove) => {
                    const tile = document.createElement("div");
                    tile.className = "photo-upload-tile";
                    const image = document.createElement("img");
                    image.src = src;
                    image.alt = alt || "Prévia da foto do local";
                    const remove = document.createElement("button");
                    remove.type = "button";
                    remove.className = "photo-upload-remove";
                    remove.textContent = "Remover";
                    remove.setAttribute("aria-label", removeLabel);
                    remove.addEventListener("click", onRemove);
                    tile.append(image, remove);
                    photoPreview.append(tile);
                };
                savedPhotos.forEach((photo, index) => appendTile(photo.url.startsWith("/api/company/uploads/") ? new URL(photo.url, API_BASE.replace(/\/api\/?$/, "")).href : photo.url, photo.alt, "Remover foto " + (index + 1), () => {
                    savedPhotos.splice(index, 1);
                    renderPhotoPreview();
                }));
                pendingPhotos.forEach((photo, index) => appendTile(photo.preview, photo.file.name, "Remover foto selecionada " + (index + 1), () => {
                    URL.revokeObjectURL(photo.preview);
                    pendingPhotos.splice(index, 1);
                    renderPhotoPreview();
                }));
            };
            renderPhotoPreview();
            fileInput.addEventListener("change", () => {
                const chosen = Array.from(fileInput.files || []);
                const remaining = Math.max(0, 8 - savedPhotos.length - pendingPhotos.length);
                const valid = [];
                const rejected = [];
                for (const file of chosen) {
                    const extension = file.name.split(".").pop().toLowerCase();
                    if (!["jpg", "jpeg", "png", "webp"].includes(extension) || (file.type && !["image/jpeg", "image/png", "image/webp"].includes(file.type))) {
                        rejected.push(file.name + " (formato não aceito)");
                    } else if (file.size <= 0 || file.size > 5 * 1024 * 1024) {
                        rejected.push(file.name + " (maior que 5 MB)");
                    } else if (valid.length < remaining) {
                        valid.push(file);
                    } else rejected.push(file.name + " (limite de 8 fotos atingido)");
                }
                pendingPhotos.push(...valid.map((file) => ({ file, preview: URL.createObjectURL(file) })));
                photoStatus.textContent = rejected.length
                    ? "Alguns arquivos não foram adicionados: " + rejected.join(", ")
                    : valid.length ? valid.length + " foto(s) selecionada(s). Salve o local para enviar." : "Nenhuma foto nova selecionada.";
                fileInput.value = "";
                renderPhotoPreview();
            });
            const geocodeButton = $("#geocode-location", m);
            const geocodeStatus = $("#geocode-status", m);
            geocodeButton.addEventListener("click", async () => {
                geocodeButton.disabled = true;
                geocodeButton.textContent = "Localizando…";
                geocodeStatus.textContent = "Buscando o endereço no OpenStreetMap…";
                try {
                    const result = await geocodeAddress({
                        street: f.elements.address.value.trim(),
                        city: f.elements.city.value.trim(),
                        state: f.elements.state.value.trim(),
                        postalCode: f.elements.postal_code.value.trim(),
                    });
                    f.elements.latitude.value = result.latitude.toFixed(6);
                    f.elements.longitude.value = result.longitude.toFixed(6);
                    geocodeStatus.textContent = result.precision === "address"
                        ? "Endereço localizado. Confira as coordenadas antes de salvar."
                        : "Não encontrei o endereço exato; usei uma posição aproximada da cidade e UF. Confira antes de salvar.";
                } catch (error) {
                    geocodeStatus.textContent = error.message;
                } finally {
                    geocodeButton.disabled = false;
                    geocodeButton.textContent = "Localizar endereço";
                }
            });
            f.addEventListener("submit", async (e) => {
                e.preventDefault();
                const submitButton = $("button[type=submit]", f);
                submitButton.disabled = true;
                try {
                const d = formData(f), num = (v) => (v === "" ? undefined : Number(v));
                const address = [d.address.trim(), d.postal_code.trim() ? `CEP ${d.postal_code.trim()}` : ""].filter(Boolean).join(", ");
                const checkedDays = $$("input[name=open_days]:checked", f).map((i) => Number(i.value));
                const weeklyHours = Object.fromEntries(checkedDays.map((day) => [String(day), {
                    opening_time: f.elements[`opening_time_${day}`].value,
                    closing_time: f.elements[`closing_time_${day}`].value,
                }]));
                const firstHours = weeklyHours[String(checkedDays[0])] || { opening_time: "08:00", closing_time: "18:00" };
                let photoItems = [...savedPhotos];
                if (pendingPhotos.length) {
                    const imageData = new FormData();
                    pendingPhotos.forEach(({ file }) => imageData.append("photos", file));
                    const uploaded = await api.post("/company/locations/photos", imageData);
                    photoItems = [...photoItems, ...(uploaded.items || [])];
                    savedPhotos = photoItems;
                    pendingPhotos.forEach(({ preview }) => URL.revokeObjectURL(preview));
                    pendingPhotos = [];
                    renderPhotoPreview();
                    photoStatus.textContent = "Fotos enviadas. Salve o local para concluir.";
                }
                const payload = { name: d.name, description: d.description, address, city: d.city, state: d.state, latitude: num(d.latitude), longitude: num(d.longitude),
                    avg_price: num(d.avg_price) ?? 0, opening_time: firstHours.opening_time, closing_time: firstHours.closing_time, weekly_hours: weeklyHours, capacity: num(d.capacity), slot_minutes: num(d.slot_minutes) ?? 60,
                    experience_type: d.experience_type, booking_mode: d.booking_mode, duration_minutes: num(d.duration_minutes), audience: d.audience,
                    age_min: num(d.age_min), age_max: num(d.age_max), accessibility_notes: d.accessibility_notes, safety_notes: d.safety_notes,
                    equipment_included: !!$("input[name=equipment_included]", f).checked,
                    open_days: checkedDays, sport_ids: $$("input[name=sport_ids]:checked", f).map((i) => Number(i.value)),
                    photos: photoItems, accepts_reservations: !!$("input[name=accepts_reservations]", f).checked };
                if (loc) payload.is_active = !!$("input[name=is_active]", f).checked;
                else payload.listing_fee_method = d.listing_fee_method;
                    await submitting(submitButton, () => (loc ? api.patch(`/company/locations/${loc.id}`, payload) : api.post("/company/locations", payload)));
                    toast(loc ? "Local atualizado!" : "Local criado!", "success"); close(); done();
                } catch (err) { showFormError(f, err); }
                finally { submitButton.disabled = false; }
            });
        } });
}

export async function renderLocais({ view }) {
    const body = shell(view, "/empresa/local", "MEUS LOCAIS", html`<button class="btn-primary" type="button" id="new-loc">+ Novo local</button>`);
    let sports = [];
    api.get("/sports", { per_page: 400 }).then((r) => { sports = r.items; }).catch(() => {});
    let items = [];
    const load = () => loadInto(body, async () => (items = (await api.get("/company/locations")).items), (list) => list.length
        ? html`<div class="stack">${list.map((l) => html`<article class="list-item"><div class="grow"><h3>${l.name} ${l.is_active ? "" : html`<span class="badge mute">Inativo</span>`}</h3>
            <p class="muted small">${l.city}/${l.state} · ${money(l.avg_price)} · ${l.weekly_hours ? "horários por dia" : `${l.opening_time}–${l.closing_time}`} · ${l.capacity} vagas/horário · ${l.sports.map((s) => s.name).join(", ") || "sem esportes"}</p>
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

/* ---------------- Assistente demonstrativo de agenda ---------------- */
export async function renderAssistant({ view }) {
    const body = shell(view, "/empresa/assistente", "ASSISTENTE DE RESERVAS");
    await loadInto(body, () => api.get("/company/assistant/agenda"), (data) => html`
        <p class="demo-notice"><strong>Automação demonstrativa:</strong> agrupa as reservas por local e horário, aponta ocupação alta e sugere preparação da equipe. Ela não altera nem cancela reservas.</p>
        <div class="stats"><div class="stat"><strong>${data.summary.reservations}</strong><span>Reservas futuras</span></div>
            <div class="stat"><strong>${data.summary.guests}</strong><span>Pessoas esperadas</span></div>
            <div class="stat"><strong>${data.summary.today_slots}</strong><span>Horários de hoje</span></div>
            <div class="stat"><strong>${data.summary.near_full_slots}</strong><span>Horários quase cheios</span></div></div>
        <section style="margin-top:28px"><h2>Sugestões automáticas</h2><ul class="assistant-suggestions">${data.suggestions.map((suggestion) => html`<li>${suggestion}</li>`)}</ul></section>
        <section style="margin-top:28px"><h2>Agenda organizada por horário</h2>
            ${data.slots.length ? html`<div class="stack">${data.slots.map((slot) => html`<article class="list-item"><div class="grow"><h3>${fmtDateTime(slot.starts_at)} · ${slot.event || slot.location}</h3>
                <p class="muted small">${slot.city} · ${slot.guests}/${slot.capacity} pessoas · ${slot.available} vaga(s) restante(s)</p>
                <p class="small">${slot.reservations.map((reservation) => `${reservation.customer} (${reservation.party_size}) · ${reservation.code}`).join(" · ")}</p></div>
                ${slot.available <= Math.max(1, Math.round(slot.capacity * 0.1)) ? html`<span class="badge warn">Poucas vagas</span>` : html`<span class="badge ok">Organizado</span>`}</article>`)}</div>`
                : emptyState({ icon: "🗓️", title: "Sem reservas futuras", text: "Quando os clientes reservarem, a agenda será organizada aqui automaticamente." })}</section>`, { skeleton: 2 });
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
    const ready = Promise.all([api.get("/company/locations").then((r) => (locations = r.items)), api.get("/sports", { per_page: 400 }).then((r) => (sports = r.items))]).catch(() => {});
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
