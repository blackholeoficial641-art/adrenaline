import { auth, isCompany, isUser, logout } from "../auth.js";
import { currentTheme, toggleTheme } from "../theme.js";
import { $, $$, html, mount } from "../utils.js";

const initial = (u) => (u.name || "?").trim()[0].toUpperCase();

function links() {
    const base = [["/", "Início"], ["/pesquisa", "Explorar"], ["/esportes", "Esportes"], ["/locais", "Locais"], ["/eventos", "Eventos"], ["/loja", "Loja"]];
    if (isUser()) base.push(["/minhas-reservas", "Minhas reservas"]);
    if (isCompany()) base.push(["/empresa", "Painel da empresa"]);
    return base;
}
const isActive = (href, path) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

export function renderNavbar(path) {
    const u = auth.user;
    const dark = currentTheme() === "dark";
    mount($("#navbar"), html`
        <div class="logo"><a href="#/" aria-label="Adrenaline — início"><span>ADRENALINE</span></a></div>
        <nav aria-label="Principal">${links().map(([h, l]) => html`<a href="#${h}" class="${isActive(h, path) ? "active" : ""}" ${isActive(h, path) ? html`aria-current="page"` : ""}>${l}</a>`)}</nav>
        <div class="nav-buttons">
            <button class="icon-btn theme-toggle desktop-only" type="button" id="theme-toggle" aria-label="Ativar tema ${dark ? "claro" : "escuro"}" aria-pressed="${dark}" title="Alternar tema">${dark ? "☀️" : "🌙"}</button>
            ${u ? html`
                <a class="icon-btn desktop-only" href="#/notificacoes" aria-label="Notificações${auth.unread ? `, ${auth.unread} não lidas` : ""}" style="display:inline-grid;place-items:center;text-decoration:none">🔔${auth.unread ? html`<span class="badge-dot" aria-hidden="true">${auth.unread > 9 ? "9+" : auth.unread}</span>` : ""}</a>
                <a class="btn-login desktop-only" href="#/perfil" style="text-decoration:none">${u.name.split(" ")[0]}</a>
                <button class="btn-cadastro desktop-only" type="button" id="logout-btn">Sair</button>`
            : html`<a class="btn-login desktop-only" href="#/login" style="text-decoration:none">Entrar</a><a class="btn-cadastro desktop-only" href="#/cadastro" style="text-decoration:none">Criar conta</a>`}
            <button class="burger" type="button" id="burger" aria-label="Abrir menu" aria-expanded="false" aria-controls="mobile-menu">☰</button>
        </div>`);
    mount($("#mobile-menu"), html`${links().map(([h, l]) => html`<a href="#${h}">${l}</a>`)}
        <button type="button" id="theme-toggle-mobile" aria-pressed="${dark}">${dark ? "☀️ Usar tema claro" : "🌙 Usar tema escuro"}</button>
        ${u ? html`<a href="#/notificacoes">🔔 Notificações${auth.unread ? ` (${auth.unread})` : ""}</a><a href="#/perfil">👤 Perfil</a><button type="button" id="logout-btn-m">Sair</button>`
            : html`<a href="#/login">Entrar</a><a class="cta" href="#/cadastro">Criar conta</a>`}`);
    closeMenu();
    const burger = $("#burger");
    burger.addEventListener("click", () => (menuOpen() ? closeMenu() : openMenu()));
    $$("#mobile-menu a, #mobile-menu button").forEach((el) => el.addEventListener("click", closeMenu));
    const out = () => { logout(); location.hash = "#/"; };
    $("#logout-btn")?.addEventListener("click", out);
    $("#logout-btn-m")?.addEventListener("click", out);
    const syncThemeButtons = (theme) => {
        const isDark = theme === "dark";
        const desktop = $("#theme-toggle"), mobile = $("#theme-toggle-mobile");
        if (desktop) { desktop.textContent = isDark ? "☀️" : "🌙"; desktop.setAttribute("aria-label", `Ativar tema ${isDark ? "claro" : "escuro"}`); desktop.setAttribute("aria-pressed", String(isDark)); }
        if (mobile) { mobile.textContent = isDark ? "☀️ Usar tema claro" : "🌙 Usar tema escuro"; mobile.setAttribute("aria-pressed", String(isDark)); }
    };
    $("#theme-toggle")?.addEventListener("click", () => syncThemeButtons(toggleTheme()));
    $("#theme-toggle-mobile")?.addEventListener("click", () => syncThemeButtons(toggleTheme()));
}
const menuOpen = () => $("#mobile-menu").classList.contains("open");
function openMenu() { const m = $("#mobile-menu"); m.hidden = false; m.classList.add("open"); $("#burger").setAttribute("aria-expanded", "true"); $("#burger").textContent = "✕"; document.body.style.overflow = "hidden"; }
export function closeMenu() { const m = $("#mobile-menu"); m.classList.remove("open"); m.hidden = true; const b = $("#burger"); if (b) { b.setAttribute("aria-expanded", "false"); b.textContent = "☰"; } document.body.style.overflow = ""; }
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && menuOpen()) { closeMenu(); $("#burger")?.focus(); } });

export function renderFooter() {
    mount($("#footer"), html`<div class="footer-logo">ADRENALINE</div><p>Descubra. Explore. Supere seus limites.</p>
        <nav class="footer-links" aria-label="Rodapé"><a href="#/esportes">Esportes</a><a href="#/locais">Locais</a><a href="#/eventos">Eventos</a><a href="#/loja">Loja</a><a href="#/quiz">Quiz</a></nav>
        <p class="copyright">© 2026 Adrenaline. Projeto acadêmico.</p>`);
}
