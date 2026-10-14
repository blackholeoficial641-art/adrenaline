import { html } from "../utils.js";

export const PAYMENT_METHOD_KEY = "adrenaline-demo-payment-method";

const METHODS = [
    ["PIX", "Pix", "▦"],
    ["BOLETO", "Boleto bancário", "▤"],
    ["VISA", "Visa", "▰"],
    ["MASTERCARD", "Mastercard", "▰"],
];

export function paymentMethodChoices(selected = "") {
    return html`<div class="payment-methods payment-methods-four booking-payment-methods" role="radiogroup" aria-label="Forma de pagamento">
        ${METHODS.map(([key, label, icon]) => html`<button class="payment-method ${selected === key ? "active" : ""}" type="button" data-payment-method="${key}" role="radio" aria-checked="${selected === key}">
            <span class="method-icon" aria-hidden="true">${icon}</span><span><strong>${label}</strong></span>
        </button>`)}
    </div>`;
}

export function bindPaymentMethodChoices(root, onChange) {
    root.querySelectorAll("[data-payment-method]").forEach((button) => button.addEventListener("click", () => {
        root.querySelectorAll("[data-payment-method]").forEach((option) => {
            const active = option === button;
            option.classList.toggle("active", active);
            option.setAttribute("aria-checked", String(active));
        });
        onChange(button.dataset.paymentMethod);
    }));
}
