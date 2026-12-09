import { $, $$, html, mount, raw, toHtml } from "../utils.js";
import { API_BASE } from "../config.js";

/* ---------- Estados ---------- */
export const loading = (n = 3) => html`<div class="grid-3" aria-busy="true" aria-label="Carregando">${Array.from({ length: n }, () => html`<div class="skeleton"></div>`)}</div>`;
export const emptyState = ({ icon = "🔎", title, text = "", action = "" }) =>
    html`<div class="state"><div class="big" aria-hidden="true">${icon}</div><h3>${title}</h3><p>${text}</p>${action}</div>`;
export const errorState = (err, retryId = "retry") =>
    html`<div class="state" role="alert"><div class="big" aria-hidden="true">⚠️</div><h3>Não foi possível carregar</h3><p>${err?.message || "Tente novamente."}</p><button class="btn-primary sm" id="${retryId}" type="button">Tentar de novo</button></div>`;

/** Carrega dados num elemento com loading → conteúdo | vazio | erro (com retry). */
export async function loadInto(el, fetcher, renderer, { skeleton = 3 } = {}) {
    mount(el, loading(skeleton));
    try {
        const data = await fetcher();
        if (!el.isConnected) return;
        mount(el, renderer(data));
    } catch (e) {
        if (!el.isConnected) return;
        mount(el, errorState(e));
        $("#retry", el)?.addEventListener("click", () => loadInto(el, fetcher, renderer, { skeleton }));
    }
}

/* ---------- Pequenos blocos ---------- */
export const stars = (rating) => {
    const r = Math.round(rating || 0);
    return html`<span class="stars" role="img" aria-label="${rating ? `Nota ${rating} de 5` : "Sem avaliações"}">${[1, 2, 3, 4, 5].map((i) => html`<span class="${i <= r ? "" : "off"}">★</span>`)}</span>`;
};
export const badge = (text, kind = "") => html`<span class="badge ${kind}">${text}</span>`;

const GRADIENT = { water: "g-water", land: "g-land", air: "g-air" };
export function media({ url, env, emoji = "🏄", cls = "sport-image", label = "", children = "" }) {
    const source = url?.startsWith("/api/") ? new URL(url, API_BASE.replace(/\/api\/?$/, "") + "/").href : url;
    return html`<div class="media ${cls} ${GRADIENT[env] || "g-default"}" data-emoji="${emoji}" ${label ? html`role="img" aria-label="${label}"` : html`aria-hidden="true"`}>
        ${source ? html`<div class="media-img" style="background-image:url('${source.replace(/'/g, "%27")}')"></div>` : ""}${children}</div>`;
}

export function field({ name, label, type = "text", value = "", required = false, hint = "", attrs = "", as = "input", options = [] }) {
    const id = `f-${name}`;
    let control;
    if (as === "textarea") control = html`<textarea id="${id}" name="${name}" ${required ? "required" : ""} ${raw(attrs)}>${value}</textarea>`;
    else if (as === "select") control = html`<select id="${id}" name="${name}" ${required ? "required" : ""}>${options.map(([v, l]) => html`<option value="${v}" ${String(v) === String(value) ? "selected" : ""}>${l}</option>`)}</select>`;
    else control = html`<input id="${id}" name="${name}" type="${type}" value="${value}" ${required ? "required" : ""} ${raw(attrs)}>`;
    return html`<div class="field" data-field="${name}"><label for="${id}">${label}${required ? html` <span aria-hidden="true">*</span>` : ""}</label>${control}${hint ? html`<div class="hint">${hint}</div>` : ""}</div>`;
}
/* ---------- Formulários ---------- */
export function clearFormErrors(form) {
    $$(".field.invalid", form).forEach((f) => { f.classList.remove("invalid"); $(".error", f)?.remove(); });
    $("[data-form-error]", form)?.remove();
}
export function showFormError(form, err) {
    clearFormErrors(form);
    let first = null;
    Object.entries(err.fields || {}).forEach(([name, msg]) => {
        const f = $(`[data-field="${name}"]`, form);
        if (!f) return;
        f.classList.add("invalid");
        const d = document.createElement("div");
        d.className = "error"; d.setAttribute("role", "alert"); d.textContent = msg;
        f.appendChild(d);
        first ||= $("input,select,textarea", f);
    });
    const general = !err.fields || !Object.keys(err.fields).length || err.code !== "validation_error";
    if (general) {
        const d = document.createElement("div");
        d.className = "form-error"; d.dataset.formError = ""; d.setAttribute("role", "alert"); d.textContent = err.message;
        form.prepend(d);
    }
    first?.focus();
}
export async function submitting(button, fn) {
    const label = button.innerHTML;
    button.disabled = true;
    button.innerHTML = `<span class="spinner" aria-hidden="true"></span>Aguarde…`;
    try { return await fn(); } finally { button.disabled = false; button.innerHTML = label; }
}
export const formData = (form) => Object.fromEntries(new FormData(form));

/* ---------- Toast ---------- */
export function toast(message, type = "info") {
    const t = document.createElement("div");
    t.className = `toast ${type}`; t.textContent = message;
    $("#toasts").appendChild(t);
    setTimeout(() => t.remove(), type === "error" ? 6500 : 4000);
}

/* ---------- Modal acessível ---------- */
export function openModal({ title, body, wide = false, onMount }) {
    const opener = document.activeElement;
    const back = document.createElement("div");
    back.className = "modal-backdrop";
    back.innerHTML = toHtml(html`<div class="modal ${wide ? "wide" : ""}" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <button class="modal-close" type="button" aria-label="Fechar">✕</button><h2 id="modal-title">${title}</h2><div class="modal-body">${body}</div></div>`);
    document.body.appendChild(back);
    document.body.style.overflow = "hidden";
    const modal = $(".modal", back);
    const close = () => { back.remove(); document.body.style.overflow = ""; document.removeEventListener("keydown", onKey); opener?.focus?.(); };
    const onKey = (e) => {
        if (e.key === "Escape") return close();
        if (e.key !== "Tab") return;
        const f = $$('a[href],button:not([disabled]),input:not([disabled]),select,textarea', modal);
        if (!f.length) return;
        const [first, last] = [f[0], f[f.length - 1]];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    $(".modal-close", modal).addEventListener("click", close);
    back.addEventListener("mousedown", (e) => { if (e.target === back) close(); });
    onMount?.(modal, close);
    ($("input,select,textarea", modal) || $(".modal-close", modal)).focus();
    return { close, modal };
}

export function confirmDialog({ title, text, confirmLabel = "Confirmar", danger = false }) {
    return new Promise((resolve) => {
        let answered = false;
        const { close } = openModal({
            title,
            body: html`<p class="muted">${text}</p><div class="modal-actions"><button type="button" class="btn-secondary sm" data-no>Voltar</button><button type="button" class="${danger ? "btn-danger" : "btn-primary sm"}" data-yes>${confirmLabel}</button></div>`,
            onMount: (m, c) => {
                $("[data-no]", m).addEventListener("click", () => { answered = true; c(); resolve(false); });
                $("[data-yes]", m).addEventListener("click", () => { answered = true; c(); resolve(true); });
            },
        });
        const obs = new MutationObserver(() => { if (!document.querySelector(".modal-backdrop") && !answered) { answered = true; resolve(false); obs.disconnect(); } });
        obs.observe(document.body, { childList: true });
    });
}

/* ---------- Seletor de estrelas ---------- */
export const starInput = (name = "rating") => html`<fieldset class="field" data-field="${name}" style="border:0;padding:0"><legend>Sua nota</legend><div class="star-input" data-stars>
    ${[1, 2, 3, 4, 5].map((i) => html`<input type="radio" name="${name}" id="${name}-${i}" value="${i}" ${i === 1 ? "required" : ""}><label for="${name}-${i}" title="${i} estrela(s)"><span class="sr-only">${i} estrela(s)</span>★</label>`)}</div></fieldset>`;
export function bindStarInput(root) {
    const wrap = $("[data-stars]", root);
    if (!wrap) return;
    const paint = () => {
        const val = Number($("input:checked", wrap)?.value || 0);
        $$("label", wrap).forEach((l, i) => l.classList.toggle("on", i < val));
    };
    wrap.addEventListener("change", paint);
    $$("input", wrap).forEach((inp) => {
        inp.addEventListener("focus", () => $(`label[for="${inp.id}"]`, wrap).classList.add("focus"));
        inp.addEventListener("blur", () => $(`label[for="${inp.id}"]`, wrap).classList.remove("focus"));
    });
}

export function pager(meta, hrefFor) {
    if (!meta || meta.pages <= 1) return "";
    return html`<nav class="pager" aria-label="Paginação">
        ${meta.page > 1 ? html`<a class="btn-secondary sm" href="${hrefFor(meta.page - 1)}">← Anterior</a>` : ""}
        <span class="muted small">Página ${meta.page} de ${meta.pages}</span>
        ${meta.page < meta.pages ? html`<a class="btn-secondary sm" href="${hrefFor(meta.page + 1)}">Próxima →</a>` : ""}</nav>`;
}
