import { api } from "../api.js";
import { auth, refreshUnread, refreshUser } from "../auth.js";
import { statusBadge } from "../components/cards.js";
import { bindStarInput, confirmDialog, emptyState, errorState, field, formData, loading, loadInto, openModal, showFormError, starInput, stars, submitting, toast } from "../components/ui.js";
import { $, $$, RES_STATUS, fmtDateTime, html, money, mount, timeAgo } from "../utils.js";

/* ------------------------- Perfil ------------------------- */
export async function renderProfile({ view }) {
    mount(view, html`<section class="page"><div id="profile"><div class="skeleton" style="height:300px"></div></div></section>`);
    let me, sports;
    try { [me, sports] = await Promise.all([api.get("/users/me"), api.get("/sports", { per_page: 400 }).then((r) => r.items)]); }
    catch (e) { return mount($("#profile", view), emptyState({ icon: "⚠️", title: "Erro ao carregar perfil", text: e.message })); }
    const mine = new Set(me.interests.map((s) => s.id));
    mount($("#profile", view), html`
        <div class="profile-head"><div class="avatar" ${me.photo_url ? html`style="background-image:url('${me.photo_url}')"` : ""} role="img" aria-label="Foto de ${me.name}">${me.photo_url ? "" : me.name[0].toUpperCase()}</div>
            <div><h1 style="font-size:36px">${me.name}</h1><p class="muted">${me.city || "Cidade não informada"} · ${me.email}</p><p style="margin-top:8px;max-width:520px">${me.bio || "Adicione uma bio para contar sua história."}</p></div></div>
        <div class="stats"><div class="stat"><strong>${me.stats.reservations}</strong><span>Reservas</span></div><div class="stat"><strong>${me.stats.completed}</strong><span>Experiências concluídas</span></div><div class="stat"><strong>${me.stats.reviews}</strong><span>Avaliações</span></div></div>
        <div class="grid-2" style="align-items:start">
        <form class="panel" id="profile-form" novalidate><h2>Editar perfil</h2>
            ${field({ name: "name", label: "Nome", value: me.name, required: true })}${field({ name: "city", label: "Cidade", value: me.city || "" })}
            ${field({ name: "photo_url", label: "URL da foto", type: "url", value: me.photo_url || "", hint: "Link https:// de uma imagem." })}
            ${field({ name: "bio", label: "Bio", as: "textarea", value: me.bio || "", attrs: 'maxlength="1000"' })}
            <fieldset class="field" style="border:0;padding:0"><legend>Esportes de interesse</legend><div class="checks">${sports.map((s) => html`<label class="chip"><input type="checkbox" name="interests" value="${s.id}" ${mine.has(s.id) ? "checked" : ""}> ${s.name}</label>`)}</div></fieldset>
            <button class="btn-primary sm" type="submit">Salvar alterações</button></form>
        <div class="stack"><div class="panel"><h2>Minhas atividades</h2><div class="row"><a class="btn-secondary sm" href="#/minhas-reservas">Minhas reservas</a><a class="btn-secondary sm" href="#/notificacoes">Notificações</a></div>
            <h3 style="margin:22px 0 10px">Avaliações</h3><div id="my-reviews"></div></div>
            <div class="panel soon"><h3>Em breve</h3><p class="muted small">Posts, conquistas e seguidores chegam nas próximas versões.</p></div></div></div>`);
    $$(".chip", view).forEach((c) => c.addEventListener("change", (e) => c.classList.toggle("on", e.target.checked)));
    $$(".chip input:checked", view).forEach((i) => i.closest(".chip").classList.add("on"));
    loadInto($("#my-reviews", view), () => api.get("/users/me/reviews"), ({ items }) => items.length
        ? html`${items.map((r) => html`<div class="review"><header><a href="#/locais/${r.location.id}"><strong>${r.location.name}</strong></a>${stars(r.rating)}</header><p class="muted small">${r.comment || ""}</p></div>`)}`
        : html`<p class="muted small">Você ainda não avaliou nenhum local.</p>`, { skeleton: 1 });
    const form = $("#profile-form", view);
    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const d = formData(form);
        const interests = $$("input[name=interests]:checked", form).map((i) => Number(i.value));
        try {
            await submitting($("button[type=submit]", form), () => api.patch("/users/me", { name: d.name, city: d.city, photo_url: d.photo_url, bio: d.bio, interests }));
            await refreshUser();
            toast("Perfil atualizado!", "success");
            renderProfile({ view });
        } catch (err) { showFormError(form, err); }
    });
}

/* ------------------------- Reservas ------------------------- */
function reviewModal(r, done) {
    openModal({ title: `Avaliar ${r.location.name}`, body: html`<form id="rv" novalidate>${starInput()}${field({ name: "comment", label: "Comentário (opcional)", as: "textarea" })}
        <div class="modal-actions"><button class="btn-primary sm" type="submit">Publicar</button></div></form>`,
        onMount: (m, close) => {
            bindStarInput(m);
            const f = $("#rv", m);
            f.addEventListener("submit", async (e) => {
                e.preventDefault();
                const d = formData(f);
                try { await submitting($("button", f), () => api.post("/reviews", { reservation_id: r.id, rating: Number(d.rating), comment: d.comment })); toast("Avaliação publicada!", "success"); close(); done(); }
                catch (err) { showFormError(f, err); }
            });
        } });
}

export async function renderReservations({ view }) {
    mount(view, html`<section class="page"><div class="page-head"><p class="subtitle">MINHA CONTA</p><h1>MINHAS <span>RESERVAS</span></h1></div>
        <div class="tabs" id="res-tabs" role="tablist"></div><div id="res-list" aria-live="polite"></div></section>`);
    let tab = "upcoming", all = [];
    const el = $("#res-list", view);
    const filters = {
        upcoming: (r) => ["PENDING", "CONFIRMED"].includes(r.status) && new Date(r.starts_at) > new Date(),
        past: (r) => r.status === "COMPLETED" || (r.status === "CONFIRMED" && new Date(r.starts_at) <= new Date()),
        cancelled: (r) => r.status === "CANCELLED",
    };
    const labels = { upcoming: "Próximas", past: "Concluídas", cancelled: "Canceladas" };
    const draw = () => {
        mount($("#res-tabs", view), html`${Object.entries(labels).map(([k, l]) => html`<button type="button" role="tab" data-tab="${k}" aria-selected="${k === tab}">${l} (${all.filter(filters[k]).length})</button>`)}`);
        $$("#res-tabs button", view).forEach((b) => b.addEventListener("click", () => { tab = b.dataset.tab; draw(); }));
        const items = all.filter(filters[tab]);
        mount(el, items.length ? html`<div class="stack">${items.map((r) => html`<article class="list-item"><div class="grow"><h3><a href="#/locais/${r.location.id}">${r.event ? r.event.name : r.location.name}</a> ${statusBadge(r.status, RES_STATUS)}</h3>
            <p class="muted small">${fmtDateTime(r.starts_at)} · ${r.location.city} · ${r.party_size} pessoa(s) · ${money(r.total_price)} · Código <strong>${r.code}</strong></p>
            <p class="small muted">Pagamento: ${r.payment_method === "CARD" ? "cartão" : r.payment_method === "BOLETO" ? "boleto" : "Pix"} · ${r.payment_status === "SIMULATED_APPROVED" ? "aprovado" : r.payment_status}</p>
            ${r.platform_fee > 0 ? html`<p class="small muted">Comissão da plataforma (1%): ${money(r.platform_fee)}</p>` : ""}</div>
            ${r.can_cancel ? html`<button class="btn-danger" type="button" data-cancel="${r.id}">Cancelar</button>` : (["PENDING", "CONFIRMED"].includes(r.status) && new Date(r.starts_at) > new Date() ? html`<span class="small muted">Fora da janela de cancelamento</span>` : "")}
            ${r.status === "COMPLETED" && !r.has_review ? html`<button class="btn-primary sm" type="button" data-review="${r.id}">Avaliar</button>` : ""}</article>`)}</div>`
            : emptyState({ icon: "🎟️", title: tab === "upcoming" ? "Nenhuma reserva próxima" : "Nada por aqui", text: "Encontre um local ou evento e reserve sua próxima aventura.", action: html`<a class="btn-primary sm" href="#/locais">Explorar locais</a>` }));
        $$("[data-cancel]", el).forEach((b) => b.addEventListener("click", async () => {
            if (!await confirmDialog({ title: "Cancelar reserva?", text: "As vagas serão liberadas para outras pessoas.", confirmLabel: "Cancelar reserva", danger: true })) return;
            try { await api.patch(`/reservations/${b.dataset.cancel}/cancel`); toast("Reserva cancelada.", "success"); load(); } catch (e) { toast(e.message, "error"); }
        }));
        $$("[data-review]", el).forEach((b) => b.addEventListener("click", () => reviewModal(all.find((r) => r.id === Number(b.dataset.review)), load)));
    };
    const load = async () => {
        mount(el, loading(2));
        try { all = (await api.get("/reservations", { per_page: 100 })).items; draw(); refreshUnread(); }
        catch (e) { mount(el, errorState(e)); $("#retry", el)?.addEventListener("click", load); }
    };
    await load();
}

/* ------------------------- Notificações ------------------------- */
export async function renderNotifications({ view }) {
    mount(view, html`<section class="page"><div class="page-head row between"><div><p class="subtitle">MINHA CONTA</p><h1><span>NOTIFICAÇÕES</span></h1></div><button class="btn-secondary sm" type="button" id="read-all">Marcar todas como lidas</button></div><div id="notifs" aria-live="polite"></div></section>`);
    const el = $("#notifs", view);
    const load = () => loadInto(el, () => api.get("/notifications", { per_page: 50 }), ({ items }) => items.length
        ? html`<div class="stack">${items.map((n) => html`<article class="list-item notif ${n.is_read ? "" : "unread"}"><div class="grow"><h3>${n.title}</h3><p class="muted small">${n.message}</p><p class="small muted">${timeAgo(n.created_at)}</p></div>
            ${n.link ? html`<a class="btn-ghost" href="${n.link}" data-read="${n.id}">Abrir →</a>` : ""}${n.is_read ? "" : html`<button class="btn-ghost" type="button" data-mark="${n.id}">Marcar como lida</button>`}</article>`)}</div>`
        : emptyState({ icon: "🔔", title: "Nenhuma notificação", text: "Avisos sobre reservas e eventos aparecerão aqui." }), { skeleton: 2 });
    await load();
    refreshUnread();
    el.addEventListener("click", async (e) => {
        const id = e.target.dataset.mark || e.target.dataset.read;
        if (!id) return;
        try { await api.patch(`/notifications/${id}/read`); if (e.target.dataset.mark) { await load(); } refreshUnread(); } catch (err) { toast(err.message, "error"); }
    });
    $("#read-all", view).addEventListener("click", async () => { try { await api.patch("/notifications/read-all"); toast("Tudo lido.", "success"); await load(); refreshUnread(); } catch (e) { toast(e.message, "error"); } });
}
