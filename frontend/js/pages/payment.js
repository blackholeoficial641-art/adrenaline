import { api } from "../api.js";
import { auth } from "../auth.js";
import { PAYMENT_METHOD_KEY } from "../components/payment-methods.js";
import { emptyState, media, submitting, toast } from "../components/ui.js";
import { navigate } from "../router.js";
import { $, html, money, mount } from "../utils.js";

const CART_KEY = "adrenaline-demo-checkout";
const METHOD_KEY = PAYMENT_METHOD_KEY;
const RESULT_KEY = "adrenaline-demo-payment-result";
const DEMO_CARDS = { "4242424242424242": "Visa", "5555555555554444": "Mastercard" };
const METHODS = { PIX: "Pix", BOLETO: "Boleto bancário", VISA: "Visa", MASTERCARD: "Mastercard" };

function readCheckout() {
    try {
        const value = JSON.parse(sessionStorage.getItem(CART_KEY) || "[]");
        if (Array.isArray(value)) return { type: "products", items: value };
        if (value?.type === "reservation" && value.payload) return value;
    } catch { /* pedido incompleto será tratado na tela */ }
    return { type: "products", items: [] };
}

function cardBrand(number) {
    const digits = number.replace(/\D/g, "");
    if (digits.startsWith("4")) return "Visa";
    if (/^(5[1-5]|2)/.test(digits)) return "Mastercard";
    return "Bandeira";
}

async function getOrder() {
    const checkout = readCheckout();
    const isReservation = checkout.type === "reservation";
    const isEvent = isReservation && Boolean(checkout.payload?.event_id);
    const cart = isReservation ? [] : (checkout.items || []).filter((item) => Number.isInteger(item.product_id) && Number.isInteger(item.quantity) && item.quantity > 0);
    if (!isReservation && !cart.length) return { checkout, invalid: true };
    let lines = [], reservation, unitPrice = 0, quantity = 1;
    if (isReservation) {
        const payload = checkout.payload;
        if (payload.event_id) {
            reservation = await api.get(`/events/${payload.event_id}`);
            if (reservation.status !== "SCHEDULED" || reservation.spots_left < payload.party_size) {
                toast("O evento não tem mais vagas suficientes. Escolha outro evento ou reduza a quantidade.", "error");
                navigate(`/eventos/${payload.event_id}`); return { checkout, invalid: true };
            }
            unitPrice = reservation.price;
        } else if (payload.location_id) {
            reservation = await api.get(`/locations/${payload.location_id}`);
            if (!reservation.accepts_reservations || reservation.avg_price === null || !payload.date || !payload.time) {
                toast("Não foi possível validar essa reserva. Volte ao local e escolha outro horário.", "error");
                navigate(`/locais/${payload.location_id}`); return { checkout, invalid: true };
            }
            const availability = await api.get(`/locations/${payload.location_id}/availability`, { date: payload.date });
            const slot = availability.slots.find((candidate) => candidate.time === payload.time);
            if (!slot || slot.available < payload.party_size) {
                toast("As vagas desse horário mudaram. Escolha outro horário.", "error");
                navigate(`/locais/${payload.location_id}`); return { checkout, invalid: true };
            }
            unitPrice = reservation.avg_price;
        } else { sessionStorage.removeItem(CART_KEY); navigate("/locais"); return { checkout, invalid: true }; }
        quantity = checkout.payload.party_size;
    } else {
        const response = await api.get("/marketplace/products");
        const products = new Map(response.items.map((product) => [product.id, product]));
        lines = cart.map(({ product_id, quantity: qty }) => ({ product: products.get(product_id), quantity: qty })).filter((line) => line.product);
        if (!lines.length) { sessionStorage.removeItem(CART_KEY); navigate("/loja"); return { checkout, invalid: true }; }
    }
    const total = isReservation ? unitPrice * quantity : lines.reduce((sum, line) => sum + line.product.price * line.quantity, 0);
    const summaryLines = isReservation ? html`<div class="booking-checkout-summary"><div class="checkout-category">${isEvent ? "INGRESSO DO EVENTO" : "RESERVA DE ATIVIDADE"}</div>
        <h3>${reservation.name}</h3><p>${isEvent ? `${reservation.location.name} · ${reservation.location.city}/${reservation.location.state}` : `${reservation.city}/${reservation.state}`}</p>
        <p>${isEvent ? new Date(reservation.starts_at).toLocaleString("pt-BR", { dateStyle: "full", timeStyle: "short" }) : `${new Date(`${checkout.payload.date}T12:00:00`).toLocaleDateString("pt-BR", { dateStyle: "full" })} às ${checkout.payload.time}`}</p>
        <p>${quantity} ${isEvent ? (quantity === 1 ? "ingresso" : "ingressos") : (quantity === 1 ? "pessoa" : "pessoas")} × ${money(unitPrice)}</p></div>`
        : html`${lines.map(({ product, quantity: qty }) => html`<div class="payment-order-line">${media({ url: product.image_url, emoji: "🎒", cls: "payment-product-image", label: product.name })}
            <div class="payment-product-name"><strong>${product.name}</strong><small>${qty} × ${money(product.price)}</small></div><strong>${money(product.price * qty)}</strong></div>`)}`;
    const backPath = isReservation ? (checkout.payload.event_id ? `/eventos/${checkout.payload.event_id}` : `/locais/${checkout.payload.location_id}`) : "/loja";
    return { checkout, isReservation, isEvent, cart, lines, reservation, quantity, total, summaryLines, backPath,
        itemCount: quantity, title: isEvent ? "Ingresso" : isReservation ? "Reserva" : "Compra na loja" };
}

function summary(order, compact = false) {
    return html`<aside class="panel payment-summary"><h2>${order.isReservation ? "Resumo da reserva" : "Resumo do pedido"}</h2>
        <div class="payment-order-lines">${order.summaryLines}</div>
        <div class="payment-subtotal"><span>${order.isReservation ? "Ingressos / participantes" : "Produtos"}</span><strong>${order.itemCount}</strong></div>
        ${order.isEvent ? html`<p class="payment-fee-note">Taxa Flowstate de 1%: ${money(order.total * 0.01)} · descontada do repasse do organizador, sem acréscimo ao ingresso.</p>` : ""}
        <div class="payment-total"><span>Total</span><strong>${money(order.total)}</strong></div>
        ${compact ? "" : ""}</aside>`;
}

async function loadView(view) {
    if (!auth.user) { navigate(`/login?next=${encodeURIComponent(location.hash.slice(1).split("?")[0] || "/pagamento")}`); return null; }
    try {
        const order = await getOrder();
        if (order.invalid) {
            if (!location.hash.includes("/locais/") && !location.hash.includes("/eventos/")) {
                mount(view, html`<section class="page"><div class="narrow">${emptyState({ icon: "🛍️", title: "Nenhum pedido para pagar", text: "Escolha produtos na loja ou uma atividade para reservar." })}<button class="btn-primary" id="back-shop" type="button">Voltar para a loja</button></div></section>`);
                $("#back-shop", view)?.addEventListener("click", () => navigate("/loja"));
            }
            return null;
        }
        return order;
    } catch (error) { mount(view, html`<section class="page"><div class="narrow">${emptyState({ icon: "⚠️", title: "Não foi possível carregar o pedido", text: error.message })}<button class="btn-primary" id="retry-payment" type="button">Tentar novamente</button></div></section>`); $("#retry-payment", view)?.addEventListener("click", () => renderPayment({ view })); return null; }
}

export async function renderPayment({ view }) {
    const order = await loadView(view); if (!order) return;
    const selected = sessionStorage.getItem(METHOD_KEY) || "PIX";
    mount(view, html`<section class="page payment-page"><div class="page-head"><p class="subtitle">FINALIZAÇÃO DO PEDIDO · ETAPA 1 DE 3</p><h1>FORMA DE <span>PAGAMENTO</span></h1><p>Escolha como deseja pagar. Você poderá revisar tudo antes de continuar.</p></div>
        <div class="payment-layout"><main class="panel payment-main"><div class="payment-step"><span>1</span><div><h2>Selecione uma forma de pagamento</h2><p class="small muted">Você poderá revisar os detalhes antes de concluir.</p></div></div>
            <div class="payment-methods payment-methods-four" role="radiogroup" aria-label="Forma de pagamento">${Object.entries(METHODS).map(([key, label]) => html`<button class="payment-method ${selected === key ? "active" : ""}" type="button" data-method="${key}" role="radio" aria-checked="${selected === key}"><span class="method-icon">${key === "PIX" ? "▦" : key === "BOLETO" ? "▤" : "▰"}</span><span><strong>${label}</strong><small>Disponível agora</small></span></button>`)}</div>
            <button class="btn-primary payment-submit" id="continue-payment" type="button">Continuar para revisão</button><button class="btn-ghost payment-back" id="back-cart" type="button">${order.isReservation ? "← Voltar à atividade" : "← Voltar à loja"}</button></main>${summary(order)}</div></section>`);
    view.querySelectorAll("[data-method]").forEach((button) => button.addEventListener("click", () => {
        sessionStorage.setItem(METHOD_KEY, button.dataset.method);
        view.querySelectorAll("[data-method]").forEach((option) => { const active = option === button; option.classList.toggle("active", active); option.setAttribute("aria-checked", String(active)); });
    }));
    $("#continue-payment", view).addEventListener("click", () => navigate("/pagamento/revisao"));
    $("#back-cart", view).addEventListener("click", () => navigate(order.backPath));
}

export async function renderReview({ view }) {
    const order = await loadView(view); if (!order) return;
    const method = sessionStorage.getItem(METHOD_KEY);
    if (!METHODS[method]) { navigate("/pagamento"); return; }
    mount(view, html`<section class="page payment-page"><div class="page-head"><p class="subtitle">FINALIZAÇÃO DO PEDIDO · ETAPA 2 DE 3</p><h1>REVISE SEU <span>PEDIDO</span></h1><p>Confira o resumo e aceite as diretrizes antes de avançar.</p></div>
        <div class="payment-layout"><main class="panel payment-main"><div class="payment-step"><span>2</span><div><h2>Revisão e diretrizes</h2><p class="small muted">Forma escolhida: <strong>${METHODS[method]}</strong></p></div></div>
            <div class="review-policy"><strong>Confira os dados antes de continuar</strong><p>Ao prosseguir, você confirma a forma de pagamento selecionada e autoriza a conclusão deste pedido.</p></div>
            <label class="payment-terms"><input type="checkbox" id="accept-demo-terms"><span>Li e aceito as diretrizes da compra.</span></label>
            <button class="btn-primary payment-submit" id="continue-payment" type="button">Continuar para ${METHODS[method]}</button><button class="btn-ghost payment-back" id="back-method" type="button">← Alterar forma de pagamento</button></main>${summary(order)}</div></section>`);
    $("#continue-payment", view).addEventListener("click", () => {
        if (!$("#accept-demo-terms", view).checked) return toast("Aceite as diretrizes para continuar.", "error");
        navigate("/pagamento/provedor");
    });
    $("#back-method", view).addEventListener("click", () => navigate(order.isReservation ? order.backPath : "/pagamento"));
}

export async function renderProvider({ view }) {
    const order = await loadView(view); if (!order) return;
    const method = sessionStorage.getItem(METHOD_KEY);
    if (!METHODS[method]) { navigate("/pagamento"); return; }
    const card = method === "VISA" || method === "MASTERCARD";
    mount(view, html`<section class="page payment-page provider-page"><div class="provider-shell"><header class="provider-header"><div class="provider-brand"><span>F</span><strong>Flowstate Pay</strong></div><span class="provider-language">Idioma<br><strong>Português</strong></span></header>
        <div class="provider-content"><main class="provider-form"><p class="provider-eyebrow">FINALIZAÇÃO DO PAGAMENTO</p><h1>${METHODS[method]}</h1><p class="muted">Informe os dados para concluir o pedido.</p>
            ${method === "PIX" ? html`<div class="provider-demo-box"><div class="provider-fake-qr">▦<small>PIX</small></div><h2>Pagamento via Pix</h2><p>Escaneie o QR Code ou copie o código abaixo.</p><label for="fake-pix">Código Pix</label><input id="fake-pix" readonly value="FLOWSTATE-PIX-${Math.random().toString(36).slice(2, 12).toUpperCase()}"></div>` : ""}
            ${method === "BOLETO" ? html`<div class="provider-demo-box"><h2>Boleto bancário</h2><p>Copie a linha digitável para concluir o pagamento.</p><label for="fake-boleto">Linha digitável</label><input id="fake-boleto" readonly value="${Array.from({ length: 47 }, () => Math.floor(Math.random() * 10)).join("")}"><div class="fake-barcode" aria-hidden="true">▌▍▏▌▌▏▍▌▏▏▌▍▌▌▏▍▏▌▌▍▏▌</div></div>` : ""}
            ${card ? html`<div class="provider-fields"><div class="provider-card-options"><p>Escolha uma bandeira:</p><button type="button" data-card="4242424242424242"><b>VISA</b></button><button type="button" data-card="5555555555554444"><b>Mastercard</b></button></div>
                <label>Número do cartão<input id="card-number" inputmode="numeric" autocomplete="off" maxlength="19" placeholder="0000 0000 0000 0000"></label><div class="provider-field-row"><label>Validade<input id="card-expiry" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="MM/AA"></label><label>CVV<input id="card-cvv" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="123"></label></div>
                <label>Nome impresso no cartão<input id="card-holder" autocomplete="off" maxlength="60" placeholder="NOME COMPLETO"></label></div>` : ""}
            <div id="provider-error" class="provider-error" aria-live="polite"></div><button class="provider-pay" id="finish-payment" type="button">${card ? "Finalizar compra" : `Pagar ${money(order.total)}`}</button>
            <button class="btn-ghost payment-back" id="back-review" type="button">← Voltar à revisão</button></main>
            <aside class="provider-order"><h2>Resumo do pedido</h2>${order.isReservation ? html`<p>${order.reservation.name} × ${order.quantity}</p>` : html`${order.lines.map(({ product, quantity }) => html`<p>${quantity} ${product.name}</p>`)}`}<div><span>Forma de pagamento</span><strong>${METHODS[method]}</strong></div><div class="provider-total"><span>Total</span><strong>${money(order.total)}</strong></div></aside></div>
            <footer class="provider-footer">Flowstate Pay</footer></div></section>`);
    if (card) {
        $("#card-number", view).addEventListener("input", (event) => { const digits = event.target.value.replace(/\D/g, "").slice(0, 16); event.target.value = digits.replace(/(\d{4})(?=\d)/g, "$1 "); });
        $("#card-expiry", view).addEventListener("input", (event) => { const digits = event.target.value.replace(/\D/g, "").slice(0, 4); event.target.value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits; });
        view.querySelectorAll("[data-card]").forEach((button) => button.addEventListener("click", () => {
            $("#card-number", view).value = button.dataset.card.replace(/(\d{4})(?=\d)/g, "$1 ");
            $("#card-holder", view).value = "CLIENTE FLOWSTATE"; $("#card-expiry", view).value = "12/30"; $("#card-cvv", view).value = "123";
        }));
    }
    $("#back-review", view).addEventListener("click", () => navigate("/pagamento/revisao"));
    $("#finish-payment", view).addEventListener("click", async (event) => {
        let pan = "";
        if (card) {
            pan = $("#card-number", view).value.replace(/\D/g, "");
            const expiry = $("#card-expiry", view).value, cvv = $("#card-cvv", view).value.trim(), holder = $("#card-holder", view).value.trim();
            const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(expiry), current = new Date();
            const future = match && (2000 + Number(match[2]) > current.getFullYear() || (2000 + Number(match[2]) === current.getFullYear() && Number(match[1]) >= current.getMonth() + 1));
            if (!DEMO_CARDS[pan] || !holder || !future || !/^\d{3,4}$/.test(cvv) || (method === "VISA" && !pan.startsWith("4")) || (method === "MASTERCARD" && !pan.startsWith("5"))) {
                return toast("Selecione a bandeira e preencha os dados do cartão.", "error");
            }
        }
        const apiMethod = method === "PIX" ? "PIX" : method === "BOLETO" ? "BOLETO" : "CARD";
        try {
            const result = await submitting(event.currentTarget, () => order.isReservation
                ? api.post("/reservations", { ...order.checkout.payload, payment_method: apiMethod })
                : api.post("/marketplace/orders", { payment_method: apiMethod, items: order.lines.map(({ product, quantity }) => ({ product_id: product.id, quantity })) }));
            const destination = order.isReservation ? "/minhas-reservas" : "/loja";
            sessionStorage.setItem(RESULT_KEY, JSON.stringify({ code: result.code, destination, kind: order.isEvent ? "ingresso" : order.isReservation ? "reserva" : "compra" }));
            sessionStorage.removeItem(CART_KEY); sessionStorage.removeItem(METHOD_KEY);
            navigate("/pagamento/aguarde");
        } catch (error) { $("#provider-error", view).textContent = error.message; }
    });
}

export async function renderWaiting({ view }) {
    if (!auth.user) { navigate(`/login?next=${encodeURIComponent("/pagamento/aguarde")}`); return; }
    let result;
    try { result = JSON.parse(sessionStorage.getItem(RESULT_KEY) || "null"); } catch { result = null; }
    if (!result?.destination) { navigate("/"); return; }
    mount(view, html`<section class="page payment-page"><div class="payment-waiting panel"><div class="waiting-spinner" aria-hidden="true"></div><p class="subtitle">PEDIDO ${result.code}</p><h1>Pagamento aprovado</h1><p>Seu ${result.kind} foi confirmado.</p><p class="muted">Você será redirecionado em instantes.</p><a class="waiting-link" id="waiting-link" href="#${result.destination}">Se não carregar, clique aqui</a></div></section>`);
    const link = $("#waiting-link", view);
    const timer = setTimeout(() => { sessionStorage.removeItem(RESULT_KEY); navigate(result.destination); }, 3500);
    link.addEventListener("click", () => { clearTimeout(timer); sessionStorage.removeItem(RESULT_KEY); });
    return () => clearTimeout(timer);
}
