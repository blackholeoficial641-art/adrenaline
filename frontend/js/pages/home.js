import { eventRow, categoryCard, miniLocation, sportCard } from "../components/cards.js";
import { createMap } from "../components/map.js";
import { emptyState, loadInto } from "../components/ui.js";
import { api } from "../api.js";
import { $, html, mount } from "../utils.js";

const BLURBS = {
    agua: "Surf, rafting, kitesurf e muito mais.", aventura: "Escalada, parapente, paraquedismo e montanhismo.",
    urbano: "Skate, BMX, parkour e outras modalidades.", velocidade: "MTB, downhill e esportes de alta velocidade.",
};

export async function render({ view }) {
    mount(view, html`
    <section class="hero" id="inicio">
        <div class="hero-content">
            <p class="subtitle">EXPLORE • SUPERE • VIVA</p>
            <h1>ENCONTRE O SEU <span>ESPORTE.</span></h1>
            <p class="hero-text">Descubra novos esportes radicais, encontre atividades que combinam com você e explore um mundo cheio de adrenalina.</p>
            <div class="hero-buttons"><a class="btn-primary" href="#/esportes">Explorar esportes →</a><a class="btn-secondary" href="#/quiz">Fazer o quiz</a></div>
        </div>
        <div class="hero-image" role="img" aria-label="Pessoa praticando esporte radical"><div class="image-overlay"><span>01</span><p>ADVENTURE<br>STARTS HERE</p></div></div>
    </section>

    <section class="categories" id="esportes" aria-labelledby="h-cat">
        <div class="section-title"><div><p class="subtitle">EXPLORE</p><h2 id="h-cat">ESCOLHA SUA <span>ADRENALINA</span></h2></div>
        <p>Encontre diferentes modalidades e descubra qual combina com você.</p></div>
        <div id="home-cats"></div>
    </section>

    <section class="featured" aria-labelledby="h-feat">
        <div class="section-title"><div><p class="subtitle">EM DESTAQUE</p><h2 id="h-feat">EXPLORE NOVAS <span>EXPERIÊNCIAS</span></h2></div><a href="#/esportes" class="see-all">Ver todos →</a></div>
        <div id="home-sports"></div>
    </section>

    <section class="featured" style="padding-top:0" aria-labelledby="h-map">
        <div class="section-title"><div><p class="subtitle">PERTO DE VOCÊ</p><h2 id="h-map">ENCONTRE <span>LOCAIS</span> NO MAPA</h2></div><a href="#/locais" class="see-all">Ver todos os locais →</a></div>
        <div id="home-map"></div>
    </section>

    <section class="quiz-section" id="quiz">
        <div class="quiz-content"><p class="subtitle">NÃO SABE POR ONDE COMEÇAR?</p>
            <h2>DESCUBRA QUAL <span>ESPORTE</span> COMBINA COM VOCÊ.</h2>
            <p>Responda algumas perguntas sobre seus gostos e seu perfil. Nosso sistema irá encontrar modalidades que podem combinar com você.</p>
            <a class="btn-primary" href="#/quiz">Fazer o quiz →</a></div>
        <div class="quiz-number" aria-hidden="true">?</div>
    </section>

    <section class="events" id="eventos" aria-labelledby="h-ev">
        <div class="section-title"><div><p class="subtitle">AGENDA</p><h2 id="h-ev">PRÓXIMOS <span>EVENTOS</span></h2></div><a href="#/eventos" class="see-all">Ver calendário →</a></div>
        <div id="home-events"></div>
    </section>`);

    loadInto($("#home-cats", view), () => api.get("/categories"),
        ({ items }) => html`<div class="category-grid">${items.map((c) => categoryCard(c, BLURBS[c.slug]))}</div>`, { skeleton: 4 });

    loadInto($("#home-sports", view), () => api.get("/sports", { featured: 1 }),
        ({ items }) => items.length ? html`<div class="sports-grid">${items.slice(0, 3).map(sportCard)}</div>` : emptyState({ title: "Nenhum esporte em destaque" }));

    loadInto($("#home-events", view), () => api.get("/events", { per_page: 4 }),
        ({ items }) => items.length ? html`<div class="event-list">${items.map(eventRow)}</div>`
            : emptyState({ icon: "📅", title: "Nenhum evento agendado", text: "Volte em breve: novos eventos são publicados toda semana." }));

    let mapHandle;
    const mapEl = $("#home-map", view);
    try {
        const { items } = await api.get("/locations", { per_page: 50 });
        if (!view.isConnected) return;
        if (!items.length) mount(mapEl, emptyState({ icon: "📍", title: "Nenhum local cadastrado ainda" }));
        else {
            mount(mapEl, html`<div class="map-section"><div class="map-box" id="home-map-box" aria-label="Mapa com os locais"></div>
                <div class="map-list" aria-label="Locais em destaque">${items.slice(0, 8).map(miniLocation)}</div></div>`);
            mapHandle = await createMap($("#home-map-box", view), items);
        }
    } catch (e) {
        mount(mapEl, emptyState({ icon: "⚠️", title: "Não foi possível carregar os locais", text: e.message }));
    }
    return () => mapHandle?.destroy();
}
