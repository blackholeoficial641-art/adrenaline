import { api } from "../api.js";
import { auth, isUser, refreshUser } from "../auth.js";
import { toast } from "../components/ui.js";
import { $, $$, html, mount } from "../utils.js";

const MEDALS = ["🥇", "🥈", "🥉"];

export async function render({ view }) {
    mount(view, html`<section class="page"><div class="quiz-card" id="quiz-box"><div class="skeleton" style="min-height:200px"></div></div></section>`);
    const box = $("#quiz-box", view);
    let questions;
    try { questions = (await api.get("/quiz/questions")).items; }
    catch (e) { return mount(box, html`<div class="state"><h3>Quiz indisponível</h3><p>${e.message}</p></div>`); }
    const answers = {};
    let step = 0;

    function ask() {
        const q = questions[step];
        mount(box, html`<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${questions.length}" aria-valuenow="${step}"><div style="width:${(step / questions.length) * 100}%"></div></div>
            <p class="subtitle">PERGUNTA ${step + 1} DE ${questions.length}</p><h1 style="font-size:30px" id="q-title" tabindex="-1">${q.text}</h1>
            <div class="options" role="group" aria-labelledby="q-title">${q.options.map((o) => html`<button type="button" class="option" data-v="${o.value}">${o.label}</button>`)}</div>
            ${step > 0 ? html`<button type="button" class="btn-ghost" id="back">← Voltar</button>` : ""}`);
        $("#q-title", box).focus();
        $$(".option", box).forEach((b) => b.addEventListener("click", () => {
            const opt = q.options.find((o) => String(o.value) === b.dataset.v);
            answers[q.id] = opt.value;
            step += 1;
            step < questions.length ? ask() : finish();
        }));
        $("#back", box)?.addEventListener("click", () => { step -= 1; ask(); });
    }

    async function finish() {
        mount(box, html`<div class="skeleton" style="min-height:200px" aria-label="Calculando resultado"></div>`);
        try {
            const { items } = await api.post("/quiz/recommend", { answers });
            mount(box, html`<p class="subtitle">RESULTADO</p><h1 style="font-size:32px" id="res-title" tabindex="-1">Seus esportes recomendados:</h1>
                <div class="podium">${items.map((r, i) => html`<div class="pos"><span class="medal" aria-hidden="true">${MEDALS[i]}</span>
                    <div><a href="#/esportes/${r.sport.id}"><strong style="font-size:20px">${r.sport.name}</strong></a>
                    <div class="small muted">${r.reasons.join(" • ") || "Boa opção para experimentar"}</div>
                    <div class="meter" role="img" aria-label="${r.match}% de compatibilidade"><i style="width:${r.match}%"></i></div></div>
                    <strong class="price">${r.match}%</strong></div>`)}</div>
                <div class="row" style="margin-top:26px"><a class="btn-primary" href="#/locais?sport=${items[0].sport.id}">Ver locais de ${items[0].sport.name} →</a>
                ${isUser() ? html`<button type="button" class="btn-secondary" id="save">Salvar nos meus interesses</button>` : ""}
                <button type="button" class="btn-ghost" id="again">Refazer</button></div>
                <p class="small muted" style="margin-top:18px">Como calculamos: comparamos ambiente, foco, formato e nível de adrenalina das suas respostas com as características de cada esporte.</p>`);
            $("#res-title", box).focus();
            $("#again", box).addEventListener("click", () => { step = 0; Object.keys(answers).forEach((k) => delete answers[k]); ask(); });
            $("#save", box)?.addEventListener("click", async (e) => {
                e.target.disabled = true;
                try {
                    const ids = [...new Set([...(auth.user.interests || []).map((s) => s.id), ...items.map((r) => r.sport.id)])];
                    await api.patch("/users/me", { interests: ids });
                    await refreshUser();
                    toast("Esportes adicionados ao seu perfil!", "success");
                } catch (err) { toast(err.message, "error"); e.target.disabled = false; }
            });
        } catch (e) { mount(box, html`<div class="state" role="alert"><h3>Não foi possível calcular</h3><p>${e.message}</p><button class="btn-primary sm" id="retry-q">Tentar de novo</button></div>`); $("#retry-q", box)?.addEventListener("click", finish); }
    }
    ask();
}
