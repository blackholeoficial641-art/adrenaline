import { api } from "../api.js";
import { auth, isUser } from "../auth.js";
import { emptyState, loadInto, media, toast } from "../components/ui.js";
import { navigate } from "../router.js";
import { $, html, money, mount } from "../utils.js";

const cart = new Map();

export async function renderShop({ view }) {
    mount(view, html`<section class="page"><div class="page-head"><p class="subtitle">EQUIPAMENTOS</p><h1>MARKET<span>PLACE</span></h1>
        <p>Produtos fictícios para demonstração da loja. A compra é simulada e não cobra dinheiro nem dados de cartão.</p></div>
        <div class="shop-layout"><div id="shop-products" aria-live="polite"></div><aside class="panel shop-cart"><h2>Sua sacola</h2><div id="shop-cart-lines"></div>
            <div class="total-line"><span>Total simulado</span><strong id="shop-total">R$ 0,00</strong></div>
            <p class="small muted">Você escolherá Pix ou cartão na próxima etapa. Nenhum pagamento real será feito.</p>
            <button class="btn-primary" id="shop-checkout" type="button" style="width:100%;margin-top:14px" disabled>Ir para pagamento</button></aside></div></section>`);

    const drawCart = (products = []) => {
        const byId = new Map(products.map((p) => [p.id, p]));
        const lines = [...cart.entries()].filter(([id, qty]) => qty > 0 && byId.has(id));
        const holder = $("#shop-cart-lines", view);
        const button = $("#shop-checkout", view);
        if (!lines.length) mount(holder, emptyState({ icon: "🛍️", title: "Sacola vazia", text: "Adicione um item fictício para simular a compra." }));
        else mount(holder, html`<div class="stack">${lines.map(([id, qty]) => { const p = byId.get(id); return html`<div class="shop-cart-line"><div><strong>${p.name}</strong><div class="small muted">${qty} × ${money(p.price)}</div></div><div class="row"><button class="btn-secondary sm" type="button" data-less="${id}" aria-label="Remover uma unidade de ${p.name}">−</button><span>${qty}</span><button class="btn-secondary sm" type="button" data-more="${id}" aria-label="Adicionar uma unidade de ${p.name}">+</button></div></div>`; })}</div>`);
        const total = lines.reduce((sum, [id, qty]) => sum + byId.get(id).price * qty, 0);
        $("#shop-total", view).textContent = money(total);
        button.disabled = !lines.length;
    };

    let products = [];
    const renderProducts = (data) => {
        products = data.items;
        if (!products.length) return emptyState({ icon: "🛍️", title: "Loja vazia", text: "Os itens demonstrativos ainda não foram cadastrados." });
        return html`<p class="demo-notice">Catálogo e estoque fictícios · itens sem venda real</p><div class="grid-3 shop-grid">${products.map((p) => html`<article class="sport-card shop-card">
            ${media({ url: p.image_url, emoji: "🎒", cls: "sport-image", label: p.name })}<div class="sport-info"><span class="badge">${p.category}</span><h3>${p.name}</h3><p>${p.description}</p>
            <div class="shop-meta"><span class="price">${money(p.price)}</span><span class="small muted">${p.stock} disponíveis</span></div>
            <button class="btn-primary sm" type="button" data-add="${p.id}" ${p.stock < 1 ? "disabled" : ""}>Adicionar à sacola</button></div></article>`)}</div>`;
    };
    const productContainer = $("#shop-products", view);
    await loadInto(productContainer, () => api.get("/marketplace/products"), renderProducts);
    drawCart(products);

    productContainer.addEventListener("click", (event) => {
        const id = Number(event.target.closest("[data-add]")?.dataset.add);
        const product = products.find((p) => p.id === id);
        if (!product) return;
        const current = cart.get(id) || 0;
        if (current >= product.stock) return toast("Você já adicionou todo o estoque disponível.", "error");
        cart.set(id, current + 1);
        drawCart(products);
    });
    $("#shop-cart-lines", view).addEventListener("click", (event) => {
        const id = Number(event.target.dataset.more || event.target.dataset.less);
        if (!id) return;
        const current = cart.get(id) || 0;
        const product = products.find((p) => p.id === id);
        cart.set(id, event.target.dataset.less ? Math.max(0, current - 1) : Math.min(product?.stock || 0, current + 1));
        drawCart(products);
    });
    $("#shop-checkout", view).addEventListener("click", async (event) => {
        const items = [...cart.entries()].filter(([, qty]) => qty > 0)
            .map(([product_id, quantity]) => ({ product_id, quantity }));
        sessionStorage.setItem("adrenaline-demo-checkout", JSON.stringify(items));
        if (!auth.user) return navigate("/login?next=%2Fpagamento");
        if (!isUser()) return toast("Entre com uma conta de usuário para finalizar a simulação.", "error");
        navigate("/pagamento");
    });
}
