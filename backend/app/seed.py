"""Dados de desenvolvimento. Idempotente: pode rodar várias vezes (get-or-create por chave natural)."""
from datetime import datetime, time, timedelta
import re
import unicodedata

from sqlalchemy import text

from .extensions import db
from .models import (Category, Company, Event, Location, LocationPhoto, Notification, Reservation, Review, Role,
                     Sport, User)
from .utils.timeutil import now_local

CATEGORIES = [
    ("Água", "agua", "🌊", "Surf, rafting, kitesurf e muito mais."),
    ("Aventura", "aventura", "🏔️", "Escalada, parapente, paraquedismo e montanhismo."),
    ("Urbano", "urbano", "🛹", "Skate, BMX, parkour e outras modalidades."),
    ("Velocidade", "velocidade", "🚴", "MTB, downhill e esportes de alta velocidade."),
]
# nome, categoria, descrição, dificuldade, intensidade, ambiente, foco, modalidade, destaque, imagem
SPORTS = [
    ("Surf", "agua", "Deslize pelas ondas e desafie seus limites.", "medium", 3, "water", "technique", "individual", True, "assets/imagens/surf.jpg"),
    ("Kitesurf", "agua", "Use a força do vento para voar sobre a água.", "hard", 4, "water", "speed", "individual", False, None),
    ("Escalada", "aventura", "Supere obstáculos e conquiste novas alturas.", "hard", 3, "land", "technique", "individual", True, "assets/imagens/climbing.jpg"),
    ("Paraquedismo", "aventura", "A queda livre mais famosa do mundo, com instrutor.", "medium", 5, "air", "speed", "both", False, None),
    ("Parapente", "aventura", "Voe em silêncio e admire a paisagem do alto.", "medium", 4, "air", "balanced", "individual", False, None),
    ("Skate", "urbano", "Manobras, velocidade e criatividade.", "medium", 3, "land", "technique", "individual", True, "assets/imagens/skate.jpg"),
    ("BMX", "urbano", "Saltos e manobras sobre duas rodas.", "medium", 4, "land", "technique", "individual", False, None),
    ("Parkour", "urbano", "Mova-se livremente superando obstáculos urbanos.", "hard", 4, "land", "technique", "both", False, None),
    ("MTB", "velocidade", "Trilhas, subidas e descidas de mountain bike.", "medium", 3, "land", "speed", "both", False, None),
    ("Downhill", "velocidade", "Descidas técnicas em altíssima velocidade.", "hard", 5, "land", "speed", "individual", False, None),
    ("Mergulho", "agua", "Explore rios, cânions e ambientes marinhos com acompanhamento adequado.", "medium", 4, "water", "technique", "both", False, None),
    ("Rafting", "agua", "Desça corredeiras em equipe, remando em sintonia.", "medium", 4, "water", "balanced", "group", False, None),
    ("Balonismo", "aventura", "Voo panorâmico em balão, normalmente condicionado ao clima.", "easy", 2, "air", "balanced", "group", False, None),
    ("Bungee jump", "aventura", "Salto pendular realizado com operador e estrutura apropriados.", "hard", 5, "air", "speed", "individual", False, None),
    ("Trekking", "aventura", "Caminhadas em trilhas, parques e áreas naturais.", "medium", 3, "land", "balanced", "both", False, None),
    ("Rapel", "aventura", "Descida vertical com técnicas e equipamentos específicos.", "hard", 4, "land", "technique", "both", False, None),
    ("Quadriciclo", "velocidade", "Passeios guiados em quadriciclo por rotas autorizadas.", "medium", 4, "land", "speed", "both", False, None),
    ("Voo indoor", "aventura", "Experiência de voo em túnel de vento vertical.", "easy", 3, "air", "balanced", "both", False, None),
]
USERS = [
    ("Admin Adrenaline", "admin@adrenaline.dev", "Admin@123", Role.ADMIN, "São Paulo"),
    ("Camila Duarte", "usuario@adrenaline.dev", "Usuario@123", Role.USER, "São Paulo"),
    ("Rafael Nunes", "usuario2@adrenaline.dev", "Usuario@123", Role.USER, "Campinas"),
    ("Maré Alta Aventuras", "empresa@adrenaline.dev", "Empresa@123", Role.COMPANY, "Ubatuba"),
    ("Pico Vertical", "empresa2@adrenaline.dev", "Empresa@123", Role.COMPANY, "São Paulo"),
]
COMPANIES = {
    "empresa@adrenaline.dev": ("Maré Alta Aventuras", "Escola de surf, rafting e experiências na água e na natureza."),
    "empresa2@adrenaline.dev": ("Pico Vertical", "Escalada, skate e esportes urbanos na cidade e no interior."),
}
# empresa, nome, descrição, endereço, cidade, UF, lat, lng, preço, abre, fecha, capacidade, esportes, foto
LOCATIONS = [
    ("empresa@adrenaline.dev", "Maré Alta Surf School", "Aulas de surf para todos os níveis com instrutores certificados, pranchas e lycras inclusas.", "Praia do Félix, s/n", "Ubatuba", "SP", -23.3720, -44.9830, 180, "07:00", "17:00", 12, ["Surf"], "assets/imagens/surf.jpg"),
    ("empresa@adrenaline.dev", "Corredeiras do Vale", "Descida de rafting no rio Jacaré-Pepira com guias experientes e almoço opcional.", "Estrada do Rio, km 8", "Brotas", "SP", -22.2825, -48.1256, 220, "08:00", "16:00", 24, ["Rafting", "MTB"], None),
    ("empresa@adrenaline.dev", "Vento Sul Kite Center", "Escola e aluguel de equipamentos de kitesurf em uma das melhores raias do Sul.", "Av. Campeche, 1200", "Florianópolis", "SC", -27.6700, -48.4900, 320, "09:00", "18:00", 8, ["Kitesurf"], None),
    ("empresa2@adrenaline.dev", "Pico Vertical Climbing Gym", "Ginásio de escalada indoor com paredes de boulder e corda, aulas para iniciantes.", "Rua Augusta, 1800", "São Paulo", "SP", -23.5560, -46.6620, 70, "10:00", "22:00", 30, ["Escalada"], "assets/imagens/climbing.jpg"),
    ("empresa2@adrenaline.dev", "Concreto Skate Park", "Pista de street e bowl com aulas e aluguel de equipamentos de proteção.", "Av. Paulista, 900 (subsolo)", "São Paulo", "SP", -23.5614, -46.6559, 35, "09:00", "21:00", 40, ["Skate", "BMX"], "assets/imagens/skate.jpg"),
    ("empresa2@adrenaline.dev", "Céu Aberto Voo Livre", "Voos duplos de parapente com instrutor, rampa com vista para o vale.", "Pedra do Baú, acesso 2", "São Bento do Sapucaí", "SP", -22.6903, -45.7345, 450, "08:00", "15:00", 10, ["Parapente"], None),
    ("empresa2@adrenaline.dev", "Salto Alto Paraquedismo", "Salto duplo a 4.000 m com instrutor, vídeo e fotos opcionais.", "Aeródromo de Boituva", "Boituva", "SP", -23.2858, -47.6790, 650, "08:00", "16:00", 16, ["Paraquedismo"], None),
]

# Atrações editoriais coletadas para o MVP. Não representam parceiros confirmados:
# ficam sem empresa e sem reserva até que o operador reivindique/valide o cadastro.
# Tupla: nome, descrição, cidade, UF, esporte, preço numérico (opcional), texto de preço,
# abertura, fechamento, dias ISO, foto relativa.
PUBLIC_ATTRACTIONS = [
    ("Centro Nacional de Paraquedismo", "Polo de saltos duplos em Boituva. Pacotes informados: R$ 549 a R$ 1.399 ou mais, conforme fotos e filmagem. Horários fornecidos variam entre dias úteis e fins de semana; confirmar com o operador.", "Boituva", "SP", "Paraquedismo", 549, "A partir de R$ 549", None, None, None, None),
    ("Parque Gasper", "Parque de aventura em Bento Gonçalves. Bungee jump e tirolesa. Valor informado para o salto: cerca de R$ 250, com gravação opcional. Horário fornecido: quarta a domingo, 09:00–18:00.", "Bento Gonçalves", "RS", "Bungee jump", 250, "A partir de R$ 250", "09:00", "18:00", "3,4,5,6,7", "assets/imagens/parque-gasper.jpeg"),
    ("EcoaBrotas", "A imagem fornecida mostra uma descida de rafting identificada como EcoaBrotas. Valores, horários e operador devem ser confirmados antes de habilitar reserva.", "Brotas", "SP", "Rafting", None, None, None, None, None, "assets/imagens/ecoabrotas.jpeg"),
    ("Parque Nacional da Serra dos Órgãos", "Área natural para trilhas e montanhismo. Consulte as regras oficiais do parque para acesso, horários e condições das trilhas.", "Teresópolis", "RJ", "Trekking", None, None, None, None, None, "assets/imagens/serra-dos-orgaos.jpeg"),
    ("Rapel em Brotas", "A foto fornecida mostra uma atividade de rapel em Brotas. Operador, valor, endereço e disponibilidade devem ser confirmados antes de publicar como experiência reservável.", "Brotas", "SP", "Rapel", None, None, None, None, None, "assets/imagens/brotas-rapel.jpeg"),
    ("Itaúna — Surf", "Praia de surf em Saquarema. O acesso à praia é público; escolas locais informam aulas avulsas de R$ 80 a R$ 150, geralmente com prancha e lycra. Horário de escola deve ser confirmado.", "Saquarema", "RJ", "Surf", 80, "Aulas a partir de R$ 80", None, None, None, "assets/imagens/itauna-surf.jpeg"),
    ("Parque Nacional da Chapada Diamantina", "Destino de trekking, travessias e cachoeiras. Acesso ao parque informado como gratuito; guias locais: aproximadamente R$ 200 a R$ 500 por dia, conforme roteiro e grupo. Confirmar regras e acesso de cada trilha.", "Palmeiras", "BA", "Trekking", None, "Acesso gratuito; guia a partir de R$ 200/dia", None, None, None, "assets/imagens/chapada-diamantina.jpeg"),
    ("Pico Paraná", "Trilhas e montanhismo na região do ponto mais alto do Sul do Brasil. Acesso informado como gratuito; apoio de guia é recomendado. Início cedo por segurança, sem horário oficial confirmado.", "Antonina", "PR", "Trekking", 0, "Acesso às trilhas informado como gratuito", None, None, None, "assets/imagens/pico-parana.jpeg"),
    ("Kitesurf em Jericoacoara", "Escolas locais oferecem aulas de kitesurf. Cursos informados entre R$ 1.200 e R$ 2.500; aluguel de equipamento entre R$ 200 e R$ 400 por diária. Horário informado para escolas: diariamente, 08:00–22:00.", "Jijoca de Jericoacoara", "CE", "Kitesurf", 1200, "Cursos a partir de R$ 1.200", "08:00", "22:00", "1,2,3,4,5,6,7", None),
    ("Noronha Diver", "Operadora de mergulho em Fernando de Noronha. Batismos e saídas guiadas informados entre R$ 600 e R$ 900; taxas ambientais podem ser cobradas à parte. Horário informado: diariamente, 10:00–20:00. Credenciais precisam de confirmação do operador.", "Fernando de Noronha", "PE", "Mergulho", 600, "Saídas a partir de R$ 600", "10:00", "20:00", "1,2,3,4,5,6,7", "assets/imagens/noronha-diver.jpeg"),
    ("ScubaMinas", "Escola e operadora de mergulho na região do Lago de Furnas. Cursos informados entre R$ 1.500 e R$ 2.500. Atendimento indicado de segunda a sexta, 08:00–17:00; atividades de fim de semana sob agendamento.", "São José da Barra", "MG", "Mergulho", 1500, "Cursos a partir de R$ 1.500", "08:00", "17:00", "1,2,3,4,5", "assets/imagens/scubaminas.jpeg"),
    ("Passeio de Balão Boituva", "Voos panorâmicos ao amanhecer. Valores informados entre R$ 450 e R$ 750 por pessoa; saídas dependem das condições de vento e confirmação do operador.", "Boituva", "SP", "Balonismo", 450, "Voos a partir de R$ 450 por pessoa", None, None, None, "assets/imagens/balao-boituva.jpeg"),
    ("Brasil Raft Park", "Parque de aventura em Três Coroas, com rafting e outras atividades. Rafting informado entre R$ 120 e R$ 200 por participante. Horário informado: diariamente, 08:00–20:00.", "Três Coroas", "RS", "Rafting", 120, "Rafting a partir de R$ 120 por pessoa", "08:00", "20:00", "1,2,3,4,5,6,7", None),
    ("Parque do Balonismo", "Parque municipal em Torres, referência de eventos de balonismo. Entrada informada como gratuita em dias comuns; voos com operadores entre R$ 500 e R$ 800. Horário informado: diariamente, 08:00–18:00.", "Torres", "RS", "Balonismo", 0, "Parque gratuito; voos a partir de R$ 500", "08:00", "18:00", "1,2,3,4,5,6,7", "assets/imagens/parque-balonismo.jpeg"),
    ("iFLY São Paulo", "Centro de voo indoor em túnel de vento. Pacotes para iniciantes informados entre R$ 250 e R$ 600. Horários variam conforme o dia; confirmar agenda antes da visita.", "São Paulo", "SP", "Voo indoor", 250, "Pacotes a partir de R$ 250", None, None, None, None),
    ("Parque Nacional de Aparados da Serra", "Trilhas de borda de cânion na região de Cambará do Sul. Ingresso informado entre R$ 90 e R$ 100; guia local entre R$ 150 e R$ 300 por grupo. Horário informado: terça a domingo, 08:00–17:00.", "Cambará do Sul", "RS", "Trekking", 90, "Ingresso a partir de R$ 90", "08:00", "17:00", "2,3,4,5,6,7", None),
    ("QuadriTour", "Passeios guiados de quadriciclo em Jijoca de Jericoacoara. Roteiros informados entre R$ 300 e R$ 600 por veículo, com capacidade informada de até duas pessoas. Saídas diurnas devem ser confirmadas.", "Jijoca de Jericoacoara", "CE", "Quadriciclo", 300, "Passeios a partir de R$ 300 por veículo", None, None, None, None),
    ("Parque Estadual do Ibitipoca", "Trilhas, grutas e piscinas naturais em Lima Duarte. Ingresso informado entre R$ 20 e R$ 40; guias entre R$ 150 e R$ 300 por passeio. Horário informado: terça a domingo, 07:00–17:00.", "Lima Duarte", "MG", "Trekking", 20, "Ingresso a partir de R$ 20", "07:00", "17:00", "2,3,4,5,6,7", None),
    ("Morro do Pai Inácio", "Subida panorâmica na Chapada Diamantina. Taxa de acesso informada entre R$ 10 e R$ 15. Horário informado: diariamente, 08:00–17:00; a subida é controlada para permitir a descida antes do anoitecer.", "Palmeiras", "BA", "Trekking", 10, "Acesso a partir de R$ 10", "08:00", "17:00", "1,2,3,4,5,6,7", None),
    ("Cachoeira do Tabuleiro", "Trilhas até a base e o topo da cachoeira em Conceição do Mato Dentro. Entrada informada em torno de R$ 20; guias entre R$ 150 e R$ 250. Horário informado: diariamente, 07:00–16:00.", "Conceição do Mato Dentro", "MG", "Trekking", 20, "Entrada a partir de R$ 20", "07:00", "16:00", "1,2,3,4,5,6,7", None),
]

DEMO_COMPANY_PASSWORD = "Empresa@123"


def _demo_slug(value):
    plain = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", plain).strip("-")[:48]


def _demo_company_for(name, city, state):
    """Create a clearly fictional, repeatable company login for local demonstrations."""
    email = f"demo-{_demo_slug(name)}@adrenaline.test"
    owner = User.query.filter_by(email=email).first()
    if not owner:
        owner = User(name=(f"Responsável demo — {name}")[:120], email=email, role=Role.COMPANY, city=city)
        owner.set_password(DEMO_COMPANY_PASSWORD)
        db.session.add(owner)
        db.session.flush()
    company = Company.query.filter_by(owner_id=owner.id).first()
    if not company:
        company = Company(owner_id=owner.id, name=(f"DEMO — {name}")[:150],
                          description="Empresa fictícia para demonstração do Flowstate; não representa afiliação real.",
                          contact_email=email)
        db.session.add(company)
        db.session.flush()
    return company


def _get_or_create(model, defaults=None, **keys):
    obj = model.query.filter_by(**keys).first()
    if not obj:
        obj = model(**keys, **(defaults or {}))
        db.session.add(obj)
        db.session.flush()
    return obj


def _t(hhmm):
    return time.fromisoformat(hhmm)


def run_seed(reset=False, include_admin=True):
    if reset:
        for m in (Review, Notification, Reservation, Event, LocationPhoto):
            m.query.delete()
        db.session.execute(text("DELETE FROM location_sports"))
        Location.query.delete()
        db.session.commit()

    cats = {slug: _get_or_create(Category, {"name": n, "icon": i, "description": d}, slug=slug)
            for n, slug, i, d in CATEGORIES}
    sports = {}
    for name, cat, desc, diff, inten, env, focus, mod, feat, img in SPORTS:
        sports[name] = _get_or_create(Sport, dict(name=name, category_id=cats[cat].id, description=desc, difficulty=diff,
                                                  intensity=inten, environment=env, focus=focus, modality=mod,
                                                  is_featured=feat, image_url=img),
                                      slug=name.lower().replace(" ", "-"))
    users = {}
    for name, email, pwd, role, city in USERS:
        if role == Role.ADMIN and not include_admin:
            continue
        u = User.query.filter_by(email=email).first()
        if not u:
            u = User(name=name, email=email, role=role, city=city)
            u.set_password(pwd)
            db.session.add(u)
            db.session.flush()
        users[email] = u
    users["usuario@adrenaline.dev"].bio = users["usuario@adrenaline.dev"].bio or "Apaixonada por adrenaline e fins de semana na natureza."
    users["usuario@adrenaline.dev"].interests = [sports["Surf"], sports["Escalada"], sports["Parapente"]]

    companies = {}
    for email, (name, desc) in COMPANIES.items():
        companies[email] = _get_or_create(Company, {"name": name, "description": desc, "contact_email": email},
                                          owner_id=users[email].id)

    locs = {}
    for (owner, name, desc, addr, city, uf, lat, lng, price, op, cl, cap, sp, photo) in LOCATIONS:
        loc = Location.query.filter_by(name=name).first()
        if not loc:
            loc = Location(company_id=companies[owner].id, name=name, description=desc, address=addr, city=city,
                           state=uf, latitude=lat, longitude=lng, avg_price=price, opening_time=_t(op),
                           closing_time=_t(cl), capacity=cap, slot_minutes=60, open_days="1,2,3,4,5,6,7")
            loc.sports = [sports[s] for s in sp]
            if photo:
                loc.photos = [LocationPhoto(url=photo, alt=f"Foto de {name}", position=0)]
            db.session.add(loc)
            db.session.flush()
        locs[name] = loc

    for name, desc, city, uf, sport_name, price, price_note, op, cl, days, photo in PUBLIC_ATTRACTIONS:
        loc = Location.query.filter_by(name=name).first()
        if not loc:
            loc = Location(name=name, company_id=None, description=desc, address=None, city=city, state=uf,
                           latitude=None, longitude=None, avg_price=price, price_note=price_note,
                           opening_time=_t(op) if op else None, closing_time=_t(cl) if cl else None,
                           open_days=days, capacity=1, slot_minutes=60, accepts_reservations=False, is_active=True)
            db.session.add(loc)
            db.session.flush()
        else:
            loc.description, loc.city, loc.state = desc, city, uf
            loc.address = loc.latitude = loc.longitude = None
            loc.avg_price, loc.price_note = price, price_note
            loc.opening_time, loc.closing_time = (_t(op) if op else None), (_t(cl) if cl else None)
            loc.open_days, loc.capacity, loc.accepts_reservations, loc.is_active = days, 1, False, True
        loc.sports = [sports[sport_name]]
        loc.photos = ([LocationPhoto(url=photo, alt=f"{name} — {sport_name}", position=0)] if photo else [])
        loc.company_id = _demo_company_for(name, city, uf).id
        # Listings remain editorial/demo entries; only real, configured partners should accept bookings.
        loc.accepts_reservations = False
        locs[name] = loc

    now = now_local()
    base = (now + timedelta(days=1)).replace(hour=0, minute=0, second=0)
    events = [
        ("Festival de Surf de Ubatuba", "Maré Alta Surf School", "Surf", 10, 9, 60, 40.0, "Campeonato amistoso com baterias para iniciantes e intermediários."),
        ("Festival de Skate na Paulista", "Concreto Skate Park", "Skate", 14, 14, 120, 25.0, "Best trick, jam de bowl e demonstrações de profissionais."),
        ("Descida Noturna de Rafting", "Corredeiras do Vale", "Rafting", 21, 17, 24, 260.0, "Experiência especial ao pôr do sol, com jantar incluso."),
        ("Open de Boulder", "Pico Vertical Climbing Gym", "Escalada", 28, 10, 50, 50.0, "Competição aberta com categorias por nível."),
        ("Dia de Voo Duplo", "Céu Aberto Voo Livre", "Parapente", 35, 8, 10, 420.0, "Condições ideais previstas; vagas limitadas."),
    ]
    for name, locname, sport, days, hour, cap, price, desc in events:
        if Event.query.filter_by(name=name).first():
            continue
        loc = locs[locname]
        db.session.add(Event(company_id=loc.company_id, location_id=loc.id, sport_id=sports[sport].id, name=name,
                             description=desc, starts_at=base + timedelta(days=days, hours=hour), capacity=cap,
                             price=price))

    # Experiências passadas (COMPLETED) para testar avaliações
    user = users["usuario@adrenaline.dev"]
    if not Reservation.query.filter_by(code="ADSEED001").first():
        past = (now - timedelta(days=10)).replace(hour=9, minute=0, second=0)
        for i, (locname, code) in enumerate([("Maré Alta Surf School", "ADSEED001"), ("Pico Vertical Climbing Gym", "ADSEED002"),
                                              ("Concreto Skate Park", "ADSEED003")]):
            loc = locs[locname]
            db.session.add(Reservation(code=code, user_id=user.id, location_id=loc.id,
                                       starts_at=past - timedelta(days=i * 3), party_size=2, unit_price=loc.avg_price,
                                       total_price=loc.avg_price * 2, status="COMPLETED"))
        other = users["usuario2@adrenaline.dev"]
        db.session.flush()
        for code, loc_name, rating, text in [
            ("ADSEED101", "Maré Alta Surf School", 5, "Instrutores incríveis, aprendi a ficar em pé na primeira aula!"),
            ("ADSEED102", "Pico Vertical Climbing Gym", 4, "Estrutura excelente, só fica cheio aos sábados."),
            ("ADSEED103", "Concreto Skate Park", 5, "Pista muito bem cuidada e ótimo ambiente."),
        ]:
            loc = locs[loc_name]
            r = Reservation(code=code, user_id=other.id, location_id=loc.id, starts_at=now - timedelta(days=20),
                            party_size=1, unit_price=loc.avg_price, total_price=loc.avg_price, status="COMPLETED")
            db.session.add(r)
            db.session.flush()
            db.session.add(Review(user_id=other.id, location_id=loc.id, reservation_id=r.id, rating=rating, comment=text))
    db.session.commit()
