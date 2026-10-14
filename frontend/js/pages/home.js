import { eventRow, categoryCard, locationCard, miniLocation } from "../components/cards.js";
import { createMap } from "../components/map.js";
import { emptyState, loadInto } from "../components/ui.js";
import { api } from "../api.js";
import { $, html, mount } from "../utils.js";

const BLURBS = {
    "jogos-de-quadra": "Futebol, vôlei, basquete, raquetes e outros jogos.",
    "jogos-de-mesa": "Bilhar, tênis de mesa, xadrez, damas e precisão.",
    aventuras: "Trilhas, escalada, paraquedismo e experiências ao ar livre.",
    "esportes-variados": "Golfe, lutas, corridas, dança e muito mais.",
};

export async function render({ view }) {
    mount(view, html`
    <section class="categories" id="esportes" aria-labelledby="h-cat">
        <div class="section-title"><div><p class="subtitle">EXPLORE</p><h1 id="h-cat">ESCOLHA SUA <span>ADRENALINA</span></h1></div>
        <p>Encontre diferentes modalidades e descubra qual combina com você.</p></div>
        <div id="home-cats"></div>
    </section>

    <section class="featured" aria-labelledby="h-feat">
        <div class="section-title"><div><p class="subtitle">EM DESTAQUE</p><h2 id="h-feat">LOCAIS PARA <span>EXPLORAR</span></h2></div><a href="#/locais" class="see-all">Ver todos os locais →</a></div>
        <div id="home-featured-locations"></div>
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

    loadInto($("#home-featured-locations", view), () => api.get("/locations", { per_page: 50 }),
        ({ items }) => {
            const withPhotos = items.filter((place) => place.photos?.some((photo) => photo.url));
            return withPhotos.length
                ? html`<div class="sports-grid">${withPhotos.slice(0, 3).map(locationCard)}</div>`
                : emptyState({ icon: "📍", title: "Nenhum local com foto cadastrado" });
        }, { skeleton: 3 });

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
