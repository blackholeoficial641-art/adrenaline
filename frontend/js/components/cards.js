import { DIFFICULTY, dayParts, fmtTime, html, money } from "../utils.js";
import { badge, media, stars } from "./ui.js";

const ENV_EMOJI = { water: "🌊", land: "⛰️", air: "🪂" };

export const categoryCard = (c, blurb) => html`<article class="category-card">
    <div class="category-icon" aria-hidden="true">${c.icon}</div><h3>${c.name}</h3>
    <p>${blurb || c.description}</p><a href="#/esportes?category=${c.id}">Explorar<span class="sr-only"> ${c.name}</span> →</a></article>`;

export const sportCard = (s) => html`<article class="sport-card">
    ${media({ url: s.image_url, env: s.environment, emoji: s.category.icon || ENV_EMOJI[s.environment], children: html`<span class="tag">${s.category.name.toUpperCase()}</span>` })}
    <div class="sport-info"><h3><a href="#/esportes/${s.id}" class="stretch">${s.name}</a></h3><p>${s.description}</p>
    <div class="sport-details"><span>${s.category.icon} ${s.category.name}</span><span>⚡ ${DIFFICULTY[s.difficulty]}</span></div></div></article>`;

export const locationCard = (l) => {
    const photo = l.photos[0];
    const openLabel = { open: "Aberto agora", closed: "Fechado agora", unknown: "Horário não informado" }[l.opening_status] || "Horário não informado";
    return html`<article class="sport-card loc-card">
        ${media({ url: photo?.url, emoji: "📍", cls: "sport-image", label: photo?.alt || "", children: html`<span class="tag">${l.sports[0]?.name || "ATRAÇÃO"}</span>` })}
        <div class="sport-info"><h3><a href="#/locais/${l.id}" class="stretch">${l.name}</a></h3>
        <p>${l.city}/${l.state}</p>
        <div class="row" style="margin-top:10px">${stars(l.rating)}<span class="small muted">${l.rating ? `${l.rating} (${l.reviews_count})` : "Novo"}</span></div>
        <div class="sport-details" style="justify-content:space-between;align-items:center"><span>${l.sports.map((s) => s.name).join(" · ")}</span><span class="price">${l.price_note || (l.avg_price !== null && l.avg_price !== undefined ? `${l.avg_price ? "a partir de " : ""}${money(l.avg_price)}` : "Consulte valores")}</span></div>
        <p class="small muted" style="margin-top:8px">${openLabel}</p></div></article>`;
};

export const eventRow = (e) => {
    const { day, mon } = dayParts(e.starts_at);
    return html`<div class="event"><div class="event-date"><strong>${day}</strong><span>${mon}</span></div>
        <div class="event-info"><h3><a href="#/eventos/${e.id}">${e.name}</a></h3>
        <p>${e.location.city} • ${e.sport.name} • ${fmtTime(e.starts_at)} • ${e.spots_left > 0 ? `${e.spots_left} vagas` : "Esgotado"}</p></div>
        <a class="btn-link" href="#/eventos/${e.id}">Ver evento →</a></div>`;
};

export const miniLocation = (l) => html`<a class="mini-loc" href="#/locais/${l.id}"><strong>${l.name}</strong>
    <div class="small muted">${l.city}/${l.state} • ${l.sports.map((s) => s.name).join(", ")}</div>
    <div class="row between small" style="margin-top:6px"><span>${l.rating ? `★ ${l.rating}` : "Sem avaliações"}</span><span class="price">${l.price_note || money(l.avg_price)}</span></div></a>`;

export const statusBadge = (status, map) => badge(map[status][0], map[status][1]);
