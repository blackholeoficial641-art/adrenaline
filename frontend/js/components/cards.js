import { DIFFICULTY, dayParts, fmtTime, html, money } from "../utils.js";
import { badge, media, stars } from "./ui.js";

export const categoryCard = (c, blurb) => html`<a class="category-card card-link" href="#/esportes?category=${c.id}" aria-label="Explorar esportes da categoria ${c.name}">
    <div class="category-icon" aria-hidden="true">${c.icon}</div><h3>${c.name}</h3>
    <p>${blurb || c.description}</p><span class="card-cta">Explorar →</span></a>`;

export const sportCard = (s) => html`<a class="sport-card card-link" href="#/esportes/${s.id}" aria-label="Ver esporte ${s.name}">
    <div class="sport-info"><h3>${s.name}</h3><p>${s.description}</p>
    <div class="sport-details"><span>${s.categories?.map((category) => `${category.icon || ""} ${category.name}`).join(" · ") || `${s.category.icon} ${s.category.name}`}</span><span>⚡ ${DIFFICULTY[s.difficulty]}</span></div></div></a>`;

export const locationCard = (l) => {
    const photo = l.photos[0];
    const openLabel = { open: "Aberto agora", closed: "Fechado agora", unknown: "Horário não informado" }[l.opening_status] || "Horário não informado";
    return html`<a class="sport-card loc-card card-link" href="#/locais/${l.id}" aria-label="Ver local ${l.name}, em ${l.city}">
        ${media({ url: photo?.url, emoji: "📍", cls: "sport-image", label: photo?.alt || "", children: html`<span class="tag">${l.sports[0]?.name || "ATRAÇÃO"}</span>` })}
        <div class="sport-info"><h3>${l.name}</h3>
        <p>${l.city}/${l.state}</p>
        <div class="row" style="margin-top:10px">${stars(l.rating)}<span class="small muted">${l.rating ? `${l.rating} (${l.reviews_count})` : "Novo"}</span></div>
        <div class="sport-details" style="justify-content:space-between;align-items:center"><span>${l.sports.map((s) => s.name).join(" · ")}</span><span class="price">${l.price_note || (l.avg_price !== null && l.avg_price !== undefined ? `${l.avg_price ? "a partir de " : ""}${money(l.avg_price)}` : "Consulte valores")}</span></div>
        <p class="small muted" style="margin-top:6px">${l.duration_minutes ? `${l.duration_minutes} min` : "Duração não informada"} · ${({ ACTIVITY: "Atividade", LESSON: "Aula", SPACE_RENTAL: "Espaço por hora", EQUIPMENT_RENTAL: "Equipamento", TICKET: "Ingresso", GUIDED_TOUR: "Passeio guiado", RIDE: "Passeio" })[l.experience_type] || "Atividade"}${l.has_accessibility_info ? " · Acessibilidade informada" : ""}</p>
        <p class="small muted" style="margin-top:8px">${openLabel}</p></div></a>`;
};

export const eventRow = (e) => {
    const { day, mon } = dayParts(e.starts_at);
    return html`<a class="event card-link" href="#/eventos/${e.id}" aria-label="Ver evento ${e.name}"><div class="event-date"><strong>${day}</strong><span>${mon}</span></div>
        <div class="event-info"><h3>${e.name}</h3>
        <p>${e.location.city} • ${e.sport.name} • ${fmtTime(e.starts_at)} • ${e.spots_left > 0 ? `${e.spots_left} vagas` : "Esgotado"}</p></div>
        <span class="btn-link">Ver evento →</span></a>`;
};

export const miniLocation = (l) => html`<a class="mini-loc" href="#/locais/${l.id}"><strong>${l.name}</strong>
    <div class="small muted">${l.city}/${l.state} • ${l.sports.map((s) => s.name).join(", ")}</div>
    <div class="row between small" style="margin-top:6px"><span>${l.rating ? `★ ${l.rating}` : "Sem avaliações"}</span><span class="price">${l.price_note || money(l.avg_price)}</span></div></a>`;

export const statusBadge = (status, map) => badge(map[status][0], map[status][1]);
