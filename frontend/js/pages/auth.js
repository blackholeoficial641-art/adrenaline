import { exchangeOAuthCode, login, oauthStartUrl, register } from "../auth.js";
import { api } from "../api.js";
import { field, formData, showFormError, submitting, toast } from "../components/ui.js";
import { navigate } from "../router.js";
import { $, html, mount } from "../utils.js";

const safeNext = (n) => (n && n.startsWith("/") && !n.startsWith("//") ? n : "/");

export function renderLogin({ view, query }) {
    mount(view, html`<section class="page"><div class="narrow panel">
        <div class="page-head" style="margin-bottom:20px"><h1>Entrar na <span>Adrenaline</span></h1><p>Acesse sua conta para reservar e avaliar.</p></div>
        <form novalidate id="login-form">
            ${field({ name: "email", label: "E-mail", type: "email", required: true, attrs: 'autocomplete="email"' })}
            ${field({ name: "password", label: "Senha", type: "password", required: true, attrs: 'autocomplete="current-password"' })}
            <button class="btn-primary" style="width:100%" type="submit">Entrar</button>
        </form>
        <div id="oauth-login" class="oauth-login" aria-live="polite"></div>
        <p class="small muted" style="margin-top:18px">Ainda não tem conta? <a href="#/cadastro" class="btn-ghost">Criar conta</a></p></div></section>`);
    const oauthBox = $("#oauth-login", view);
    api.get("/auth/oauth/providers").then(({ providers }) => {
        const enabled = [
            ["google", "Google", "G"],
            ["github", "GitHub", "GH"],
        ].filter(([key]) => providers?.[key]);
        mount(oauthBox, enabled.length ? html`<div class="oauth-divider"><span>ou continue com</span></div>
            <div class="oauth-buttons">${enabled.map(([key, label, mark]) => html`<a class="oauth-button" href="${oauthStartUrl(key, safeNext(query.next))}"><span class="oauth-mark">${mark}</span> ${label}</a>`)}</div>`
            : html`<p class="oauth-hint">Login com Google e GitHub aparece aqui após configurar os provedores.</p>`);
    }).catch(() => { oauthBox.hidden = true; });

    if (query.oauth_error) {
        const messages = {
            cancelled: "Login social cancelado.",
            email_unverified: "O provedor precisa confirmar um e-mail verificado para criar a conta.",
            not_configured: "Esse login social ainda não está configurado.",
            sign_in_failed: "Não foi possível concluir o login social. Tente novamente.",
        };
        toast(messages[query.oauth_error] || messages.sign_in_failed, "error");
    }
    if (query.oauth_code || query.oauth_error) {
        history.replaceState(history.state, "", `${location.pathname}${location.search}#/login`);
    }
    if (query.oauth_code) {
        exchangeOAuthCode(query.oauth_code).then(() => {
            toast("Login realizado com sucesso!", "success");
            navigate(safeNext(query.next));
        }).catch((err) => toast(err.message || "Não foi possível concluir o login social.", "error"));
    }

    const form = $("#login-form", view);
    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const d = formData(form);
        try {
            await submitting($("button", form), () => login(d.email, d.password));
            toast("Bem-vindo(a) de volta!", "success");
            navigate(safeNext(query.next));
        } catch (err) { showFormError(form, err); }
    });
}

export function renderRegister({ view }) {
    mount(view, html`<section class="page"><div class="narrow panel">
        <div class="page-head" style="margin-bottom:20px"><h1>Criar <span>conta</span></h1><p>Leva menos de um minuto.</p></div>
        <form novalidate id="reg-form">
            <div class="radio-tabs" role="radiogroup" aria-label="Tipo de conta">
                <label class="chip on"><input type="radio" name="account_type" value="USER" checked> Sou aventureiro(a)</label>
                <label class="chip"><input type="radio" name="account_type" value="COMPANY"> Sou uma empresa</label></div>
            <div id="company-field" hidden>${field({ name: "company_name", label: "Nome da empresa" })}</div>
            ${field({ name: "name", label: "Seu nome", required: true, attrs: 'autocomplete="name"' })}
            ${field({ name: "email", label: "E-mail", type: "email", required: true, attrs: 'autocomplete="email"' })}
            ${field({ name: "city", label: "Cidade", attrs: 'autocomplete="address-level2"' })}
            ${field({ name: "password", label: "Senha", type: "password", required: true, hint: "Mínimo de 8 caracteres, com letras e números.", attrs: 'autocomplete="new-password" minlength="8"' })}
            <button class="btn-primary" style="width:100%" type="submit">Criar conta</button>
        </form>
        <p class="small muted" style="margin-top:18px">Já tem conta? <a href="#/login" class="btn-ghost">Entrar</a></p></div></section>`);
    const form = $("#reg-form", view);
    form.addEventListener("change", (e) => {
        if (e.target.name !== "account_type") return;
        view.querySelectorAll(".radio-tabs .chip").forEach((c) => c.classList.toggle("on", c.contains(e.target)));
        $("#company-field", view).hidden = e.target.value !== "COMPANY";
    });
    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const d = formData(form);
        if (d.account_type !== "COMPANY") delete d.company_name;
        try {
            const user = await submitting($("button[type=submit]", form), () => register(d));
            toast("Conta criada com sucesso!", "success");
            navigate(user.role === "COMPANY" ? "/empresa" : "/esportes");
        } catch (err) { showFormError(form, err); }
    });
}
