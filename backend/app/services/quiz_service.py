"""Quiz por regras simples e transparentes (sem IA). Pontuação máxima = 12."""
from ..errors import ApiError
from ..models import Sport

QUESTIONS = [
    {"id": "environment", "text": "Você prefere água, terra ou ar?", "options": [
        {"value": "water", "label": "Água 🌊"}, {"value": "land", "label": "Terra 🏔️"},
        {"value": "air", "label": "Ar 🪂"}, {"value": "any", "label": "Tanto faz"}]},
    {"id": "focus", "text": "Prefere velocidade ou técnica?", "options": [
        {"value": "speed", "label": "Velocidade ⚡"}, {"value": "technique", "label": "Técnica 🎯"},
        {"value": "balanced", "label": "Um pouco dos dois"}]},
    {"id": "modality", "text": "Aventura individual ou em grupo?", "options": [
        {"value": "individual", "label": "Individual"}, {"value": "group", "label": "Em grupo"},
        {"value": "both", "label": "Os dois"}]},
    {"id": "intensity", "text": "Qual nível de adrenalina você procura?", "options": [
        {"value": 2, "label": "Tranquilo"}, {"value": 3, "label": "Moderado"},
        {"value": 4, "label": "Intenso"}, {"value": 5, "label": "Extremo"}]},
]
MAX_SCORE = 4 + 3 + 2 + 3
ENV_LABEL = {"water": "na água", "land": "em terra", "air": "no ar"}


def score_sport(sport, a):
    score, reasons = 0, []
    if a["environment"] == "any":
        score += 2
    elif sport.environment == a["environment"]:
        score += 4
        reasons.append(f"Acontece {ENV_LABEL[sport.environment]}")
    if sport.focus == a["focus"]:
        score += 3
        reasons.append("Combina com seu foco em " + ("velocidade" if sport.focus == "speed" else "técnica" if sport.focus == "technique" else "equilíbrio"))
    elif "balanced" in (sport.focus, a["focus"]):
        score += 1
    if sport.modality == a["modality"]:
        score += 2
        reasons.append("Formato " + {"individual": "individual", "group": "em grupo", "both": "individual ou em grupo"}[sport.modality])
    elif "both" in (sport.modality, a["modality"]):
        score += 1
    diff = abs(sport.intensity - a["intensity"])
    score += max(0, 3 - diff)
    if diff <= 1:
        reasons.append("Nível de adrenalina próximo do que você busca")
    return score, reasons


def recommend(answers, top=3):
    if not isinstance(answers, dict):
        raise ApiError(400, "invalid_json", "Envie as respostas em JSON.")
    valid = {q["id"]: [o["value"] for o in q["options"]] for q in QUESTIONS}
    clean, errors = {}, {}
    for qid, options in valid.items():
        val = answers.get(qid)
        if val not in options:
            errors[qid] = "Resposta inválida ou ausente."
        else:
            clean[qid] = val
    if errors:
        raise ApiError(422, "validation_error", "Responda todas as perguntas.", fields=errors)
    scored = []
    for s in Sport.query.filter_by(is_active=True).all():
        sc, reasons = score_sport(s, clean)
        scored.append((sc, s, reasons))
    scored.sort(key=lambda t: (-t[0], t[1].name))
    return [{"rank": i + 1, "score": sc, "match": round(sc / MAX_SCORE * 100), "reasons": reasons, "sport": s}
            for i, (sc, s, reasons) in enumerate(scored[:top])]
