import { emptyState } from "../components/ui.js";
import { html, mount } from "../utils.js";

export const notFound = ({ view }) => mount(view, html`<section class="page">${emptyState({ icon: "🧭", title: "Página não encontrada", text: "O endereço não existe ou foi movido.", action: html`<a class="btn-primary" href="#/">Voltar ao início</a>` })}</section>`);
export const forbidden = ({ view }) => mount(view, html`<section class="page">${emptyState({ icon: "🔒", title: "Acesso não autorizado", text: "Sua conta não tem permissão para acessar esta área.", action: html`<a class="btn-primary" href="#/">Voltar ao início</a>` })}</section>`);
