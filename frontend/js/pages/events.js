import { api } from "../api.js";
import { auth, isUser } from "../auth.js";
import { eventRow } from "../components/cards.js";
import { bindPaymentMethodChoices, PAYMENT_METHOD_KEY, paymentMethodChoices } from "../components/payment-methods.js";
import { emptyState, field, formData, loadInto, media, pager, toast } from "../components/ui.js";
import { navigate } from "../router.js";
import { $, fmtDateTime, html, money, mount, qs } from "../utils.js";

export async function renderList({ view, query }) {
    mount(view, html`<section class="page"><div class="page-head"><p class="subtitle">AGENDA</p><h1>PRÓXIMOS <span>EVENTOS</span></h1><p>Festivais, campeonatos e experiências especiais para marcar no calendário.</p></div>
        <form class="filters filters-events" id="filters" role="search" aria-label="Filtrar eventos">
            ${field({ name: "q", label: "Buscar", value: query.q || "" })}
            ${field({ name: "sport", label: "Esporte", as: "select", value: query.sport || "", options: [["", "Todos"]] })}
            ${field({ name: "city", label: "Cidade", value: query.city || "" })}
            ${field({ name: "date_from", label: "A partir de", type: "date", value: query.date_from || "" })}
            <button class="btn-primary sm" type="submit" style="height:46px">Filtrar</button></form>
        <div id="ev-list" aria-live="polite"></div></section>`);
    api.get("/sports", { per_page: 400 }).then(({ items }) => {
        const sel = $("select[name=sport]", view);
        if (sel) sel.innerHTML = `<option value="">Todos</option>` + items.map((s) => `<option value="${s.id}" ${String(s.id) === query.sport ? "selected" : ""}>${s.name.replace(/</g, "&lt;")}</option>`).join("");
    }).catch(() => {});
    $("#filters", view).addEventListener("submit", (e) => { e.preventDefault(); navigate("/eventos" + qs(formData(e.target))); });
    const { page: _p, ...rest } = query;
    const page = Number(query.page || 1);
    loadInto($("#ev-list", view), () => api.get("/events", { ...rest, page, per_page: 10 }),
        ({ items, meta }) => items.length ? html`<div class="event-list">${items.map(eventRow)}</div>${pager(meta, (p) => `#/eventos${qs({ ...rest, page: p })}`)}`
            : emptyState({ icon: "📅", title: "Nenhum evento encontrado", text: "Tente alterar seus filtros.", action: html`<a class="btn-primary sm" href="#/eventos">Limpar filtros</a>` }), { skeleton: 3 });
}

export async function renderDetail({ view, params }) {
    mount(view, html`<section class="page"><div id="ev-root"><div class="skeleton" style="height:360px"></div></div></section>`);
    const root = $("#ev-root", view);
    let ev;
    try { ev = await api.get(`/events/${params.id}`); }
    catch (e) { return mount(root, emptyState({ icon: e.status === 404 ? "🧭" : "⚠️", title: e.status === 404 ? "Evento não encontrado" : "Erro ao carregar", text: e.message, action: html`<a class="btn-primary sm" href="#/eventos">Ver eventos</a>` })); }
    document.title = `${ev.name} | Adrenaline`;
    const cancelled = ev.status !== "SCHEDULED";
    const past = new Date(ev.starts_at) <= new Date();
    const closed = cancelled || past || ev.spots_left < 1;
    const savedMethod = sessionStorage.getItem(PAYMENT_METHOD_KEY);
    const paymentMethod = ["PIX", "BOLETO", "VISA", "MASTERCARD"].includes(savedMethod) ? savedMethod : "";
    mount(root, html`<p class="crumbs"><a href="#/eventos">Eventos</a> / ${ev.name}</p>
        <div class="detail"><div>
            ${media({ url: ev.image_url, emoji: "🎟️", cls: "sport-image", label: ev.name })}
            <h1 style="margin-top:24px">${ev.name}</h1>
            ${cancelled ? html`<p class="form-error" role="status">Este evento foi cancelado.</p>` : ""}
            <div class="facts" style="margin:18px 0"><div class="fact"><b>Quando</b>${fmtDateTime(ev.starts_at)}</div>
                <div class="fact"><b>Esporte</b><a href="#/esportes/${ev.sport.id}">${ev.sport.name}</a></div>
                <div class="fact"><b>Local</b><a href="#/locais/${ev.location.id}">${ev.location.name}</a><br><span class="small muted">${ev.location.city}/${ev.location.state}</span></div>
                <div class="fact"><b>Organização</b>${ev.company.name}</div></div>
            <section><h2>Sobre o evento</h2><p class="muted" style="line-height:1.7">${ev.description || "Sem descrição."}</p></section></div>
        <aside class="booking panel"><h2>Participar</h2>
            <p class="price" style="font-size:28px">${money(ev.price)}<span class="muted small" style="font-weight:400"> / pessoa</span></p>
            <p class="small muted" style="margin:6px 0 18px">${closed ? (cancelled ? "Evento cancelado" : past ? "Evento encerrado" : "Vagas esgotadas") : `${ev.spots_left} de ${ev.capacity} vagas disponíveis`}</p>
            <form id="ev-form" novalidate>${field({ name: "party_size", label: "Quantidade de ingressos", type: "number", value: "1", attrs: `min="1" max="${Math.min(50, Math.max(ev.spots_left, 1))}"` })}
            <div class="field"><span class="label" style="font-weight:700;font-size:14px;display:block;margin-bottom:7px">Forma de pagamento</span>${paymentMethodChoices(paymentMethod)}</div>
            <div class="total-line"><span>Total dos ingressos</span><span id="ev-total">${money(ev.price)}</span></div>
            <p class="small muted">Comissão Flowstate (1%, calculada sobre os ingressos): <strong id="ev-fee">${money(ev.price * 0.01)}</strong>. Descontada do repasse da empresa.</p>
            <button class="btn-primary" style="width:100%" type="submit" ${closed || !paymentMethod ? "disabled" : ""}>Comprar</button></form></aside></div>`);
    const form = $("#ev-form", view);
    let selectedMethod = paymentMethod;
    bindPaymentMethodChoices(form, (method) => {
        selectedMethod = method;
        sessionStorage.setItem(PAYMENT_METHOD_KEY, method);
        $("button[type=submit]", form).disabled = closed;
    });
    form.elements.party_size.addEventListener("input", (e) => {
        const total = ev.price * (Number(e.target.value) || 0);
        $("#ev-total", view).textContent = money(total);
        $("#ev-fee", view).textContent = money(total * 0.01);
    });
    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const data = formData(form);
        if (!selectedMethod) return toast("Escolha uma forma de pagamento para continuar.", "error");
        const quantity = Number(data.party_size);
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > ev.spots_left) return toast("A quantidade escolhida não está disponível.", "error");
        sessionStorage.setItem("adrenaline-demo-checkout", JSON.stringify({ type: "reservation", payload: {
            event_id: ev.id, party_size: quantity, payment_method: selectedMethod,
        } }));
        sessionStorage.setItem(PAYMENT_METHOD_KEY, selectedMethod);
        if (!auth.user) return navigate("/login?next=%2Fpagamento%2Frevisao");
        if (!isUser()) return toast("Apenas contas de usuário podem reservar.", "error");
        navigate("/pagamento/revisao");
    });
}
