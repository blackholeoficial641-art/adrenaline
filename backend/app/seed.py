"""Dados de desenvolvimento. Idempotente: pode rodar várias vezes (get-or-create por chave natural)."""
from datetime import time
import re
import unicodedata

from sqlalchemy import text

from .extensions import db
from .models import (Category, Company, Event, Location, LocationPhoto, Notification, Product, Reservation, Review,
                     Role, Sport, User)
from .catalog_data import CATALOG_ITEMS

CATEGORIES = [
    ("Jogos de quadra", "jogos-de-quadra", "🏟️", "Esportes coletivos, raquetes e modalidades praticadas em quadra ou campo."),
    ("Jogos de mesa", "jogos-de-mesa", "🎱", "Jogos de tabuleiro, cartas, bilhar, dardos e tênis de mesa."),
    ("Aventuras", "aventuras", "🧗", "Trilhas, esportes ao ar livre, aventuras radicais e experiências na natureza."),
    ("Esportes variados", "esportes-variados", "🏅", "Lutas, treinamento, boliche, golfe, dança e outras modalidades."),
]

# Formas específicas do mesmo esporte são reunidas na modalidade geral.
SPORT_ALIASES = {
    "futebol-de-campo": "Futebol", "futebol-society": "Futebol", "futebol-de-areia": "Futebol",
    "futebol-7": "Futebol", "futsal": "Futebol",
    "flag-football": "Futebol americano",
    "basquete-3x3": "Basquete",
    "volei-de-quadra": "Vôlei", "volei-de-praia": "Vôlei",
    "rugby-sevens": "Rugby", "handebol-de-praia": "Handebol",
    "hoquei-sobre-grama": "Hóquei", "hoquei-indoor": "Hóquei", "hoquei-sobre-patins": "Hóquei",
    "hoquei-no-gelo": "Hóquei",
    "tenis-de-mesa": "Tênis de mesa", "ping-pong": "Tênis de mesa",
    "bilhar-competitivo": "Bilhar", "sinuca": "Bilhar", "snooker": "Bilhar",
    "boliche-competitivo": "Boliche", "minigolfe": "Golfe", "footgolf": "Golfe",
    "tiro-com-arco-recreativo": "Tiro com arco", "tiro-com-arco-competitivo": "Tiro com arco",
    "tiro-esportivo-competitivo": "Tiro esportivo",
    "natacao-em-aguas-abertas": "Natação", "natacao-com-nadadeiras": "Natação",
    "mergulho-autonomo-scuba-diving": "Mergulho", "mergulho-livre-freediving": "Mergulho",
    "apneia-esportiva": "Mergulho", "surfe": "Surf", "longboard-surf": "Surf",
    "stand-up-paddle-sup": "Stand up paddle", "stand-up-paddle": "Stand up paddle",
    "caiaque-maritimo": "Caiaque", "passeio-de-caiaque-em-rios": "Caiaque",
    "canoagem-oceanica": "Canoagem", "pesca-em-alto-mar": "Pesca esportiva", "pesca-com-fly": "Pesca esportiva",
    "trilha-hiking": "Trilha", "trekking": "Trilha", "travessias-de-montanha": "Travessia de montanha",
    "travessias-guiadas": "Travessia de montanha", "alpinismo": "Escalada",
    "escalada-esportiva": "Escalada", "escalada-tradicional": "Escalada", "escalada-indoor": "Escalada",
    "escalada-em-gelo": "Escalada", "escalada-no-gelo": "Escalada", "boulder": "Escalada",
    "rapel-em-cachoeira": "Rapel", "rapel-em-pontes-ou-estruturas": "Rapel",
    "canyoning-guiado": "Canyoning", "canionismo": "Canyoning",
    "downhill": "MTB", "mountain-bike": "MTB", "passeio-de-mtb": "MTB", "passeio-de-mountain-bike": "MTB",
    "bungee-jumping": "Bungee jump", "rope-jumping": "Bungee jump", "pendulo-humano": "Bungee jump",
    "paraquedismo-duplo": "Paraquedismo", "salto-duplo-de-paraquedas": "Paraquedismo",
    "tunel-de-vento": "Voo indoor", "parapente-duplo": "Parapente",
    "asa-delta-com-instrutor": "Asa-delta", "voo-de-balao": "Balonismo",
    "tirolesa-gigante": "Tirolesa", "super-tirolesa": "Tirolesa", "quadriciclo-atv": "Quadriciclo",
    "passeio-de-quadriciclo": "Quadriciclo", "passeio-4x4": "Off-road", "passeio-off-road": "Off-road",
    "corrida-de-drones-fpv": "Corrida de drones", "corrida-de-drones": "Corrida de drones",
    "passeio-de-jet-ski": "Jet ski", "supercross": "Motocross",
    "passeio-de-buggy": "Buggy",
    "passeio-de-barco-em-rios": "Passeio de barco",
    "passeio-de-barco-em-cachoeiras-quando-permitido": "Passeio de barco",
    "salto-duplo-de-paraquedas": "Paraquedismo",
    "parkour-recreativo": "Parkour", "corrida-de-obstaculos-recreativa": "Corrida de obstáculos",
    "maratona-e-meia-maratona": "Corrida de rua", "corrida-de-revezamento": "Corrida de rua",
    "orientacao-recreativa": "Orientação", "orientacao-esportiva": "Orientação",
    "xadrez-esportivo": "Xadrez", "ginastica-artistica": "Ginástica", "ginastica-ritmica": "Ginástica",
    "ginastica-acrobatica": "Ginástica", "ginastica-de-trampolim": "Ginástica",
    "spinning": "Ciclismo indoor", "indoor-cycling": "Ciclismo indoor",
    "camping-tradicional": "Camping", "acampamento-selvagem-com-guia": "Camping",
    "camping-em-montanha": "Camping", "camping-em-praia": "Camping", "acampamento-de-aventura": "Camping",
    "hipismo": "Equitação", "passeio-a-cavalo": "Equitação", "cavalgada-em-trilha": "Equitação",
    "salto-equestre": "Equitação", "adestramento-equestre": "Equitação",
    "concurso-completo-de-equitacao": "Equitação", "enduro-equestre": "Equitação",
    "polo-equestre": "Equitação", "laco-esportivo": "Equitação",
    "provas-de-tres-tambores": "Equitação", "redeas": "Equitação",
    "danca-de-salao": "Dança", "hip-hop": "Dança", "breakdance": "Dança",
    "danca-contemporanea": "Dança", "jazz-dance": "Dança", "ballet": "Dança",
    "pole-dance-esportivo": "Dança", "danca-acrobatica": "Dança", "danca-urbana": "Dança",
    "salsa": "Dança", "bachata": "Dança", "forro": "Dança", "tango": "Dança",
    "k-pop-dance": "Dança", "danca-aerea": "Dança", "zumba": "Dança",
    "acrobacia-de-solo": "Acrobacia", "tecido-acrobatico": "Acrobacia",
    "lira-aerea": "Acrobacia", "trapezio": "Acrobacia",
    "esqui-alpino": "Esqui", "esqui-cross-country": "Esqui", "freeski": "Esqui",
    "corrida-de-obstaculos": "Corrida de obstáculos",
    "boliche-competitivo": "Boliche", "kart-indoor": "Kart", "kart-outdoor": "Kart",
    "kart-profissional": "Kart", "bmx-freestyle": "BMX", "bmx-racing": "BMX",
    "downhill-mtb": "MTB", "enduro-mtb": "MTB", "cross-country-mtb": "MTB",
    "skate-street": "Skate", "skate-park": "Skate", "skate-vertical-vert": "Skate",
    "patinacao-inline": "Patinação", "patinacao-artistica": "Patinação",
    "patinacao-de-velocidade": "Patinação", "patinacao-recreativa": "Patinação",
    "caminhada-ecologica": "Trilha", "caminhada-noturna": "Trilha",
    "caminhada-de-longa-distancia": "Trilha", "trilha-hiking": "Trilha",
    "trilha-trail-running": "Corrida em trilha", "corrida-em-trilha-trail-running": "Corrida em trilha",
    "parede-de-escalada-recreativa": "Escalada", "arvorismo-infantil": "Arvorismo",
    "natacao-em-aguas-abertas": "Natação", "nado-artistico": "Natação",
    "saltos-ornamentais": "Natação", "snorkeling": "Mergulho",
    "wing-foil": "Windsurf", "wakesurf": "Wakeboard",
    "automobilismo-de-pista": "Automobilismo", "rallycross": "Rally",
    "track-day": "Automobilismo", "arrancada": "Automobilismo", "drift": "Automobilismo",
    "enduro-de-motocicleta": "Motocross", "trial-de-motocicleta": "Motocross",
    "passeio-de-jet-ski": "Jet ski", "utv-off-road": "Off-road", "passeio-4x4": "Off-road",
    "observacao-de-fauna": "Observação de animais", "observacao-de-aves": "Observação de animais",
    "exploracao-de-cavernas": "Espeleologia", "corrida-de-revezamento": "Corrida de rua",
    "maratona-e-meia-maratona": "Corrida de rua", "corrida-de-obstaculos-recreativa": "Corrida de obstáculos",
}
# nome, categoria, descrição, dificuldade, intensidade, ambiente, foco, modalidade, destaque, imagem
SPORTS = [
    ("Surf", "agua", "Deslize pelas ondas e desafie seus limites.", "medium", 3, "water", "technique", "individual", True, "assets/imagens/itauna-surf.jpeg"),
    ("Kitesurf", "agua", "Use a força do vento para voar sobre a água.", "hard", 4, "water", "speed", "individual", False, None),
    ("Escalada", "aventura", "Supere obstáculos e conquiste novas alturas.", "hard", 3, "land", "technique", "individual", True, "assets/imagens/pico-parana.jpeg"),
    ("Paraquedismo", "aventura", "A queda livre mais famosa do mundo, com instrutor.", "medium", 5, "air", "speed", "both", False, None),
    ("Parapente", "aventura", "Voe em silêncio e admire a paisagem do alto.", "medium", 4, "air", "balanced", "individual", False, None),
    ("Skate", "urbano", "Manobras, velocidade e criatividade.", "medium", 3, "land", "technique", "individual", True, "assets/imagens/esportes/skate.svg"),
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
    ("Futebol", "quadras-equipes", "Jogue em campo ou quadra, em partidas recreativas e torneios.", "medium", 3, "land", "balanced", "group", True, "assets/imagens/esportes/futebol.svg"),
    ("Futsal", "quadras-equipes", "Partidas rápidas em quadra para reunir o time.", "medium", 4, "land", "speed", "group", False, "assets/imagens/esportes/futsal.svg"),
    ("Vôlei", "quadras-equipes", "Esporte coletivo para quadras, areia e espaços escolares.", "medium", 3, "land", "technique", "group", True, "assets/imagens/esportes/volei.svg"),
    ("Basquete", "quadras-equipes", "Treinos, partidas e desafios de arremesso em quadra.", "medium", 4, "land", "technique", "group", False, "assets/imagens/esportes/basquete.svg"),
    ("Tênis", "quadras-equipes", "Partidas individuais ou em duplas em quadras preparadas.", "medium", 3, "land", "technique", "both", False, "assets/imagens/esportes/tenis.svg"),
    ("Beach tennis", "quadras-equipes", "Jogue em equipe na areia e aproveite partidas descontraídas.", "easy", 3, "land", "balanced", "both", False, "assets/imagens/esportes/beach-tennis.svg"),
]
USERS = [
    ("Admin Adrenaline", "admin@adrenaline.dev", "Admin@123", Role.ADMIN, "São Paulo"),
    ("Camila Duarte", "usuario@adrenaline.dev", "Usuario@123", Role.USER, "São Paulo"),
    ("Rafael Nunes", "usuario2@adrenaline.dev", "Usuario@123", Role.USER, "Campinas"),
    ("Maré Alta Aventuras", "empresa@adrenaline.dev", "Empresa@123", Role.COMPANY, "Ubatuba"),
    ("Pico Vertical", "empresa2@adrenaline.dev", "Empresa@123", Role.COMPANY, "São Paulo"),
    ("Arena Bairro a Bairro", "empresa3@adrenaline.dev", "Empresa@123", Role.COMPANY, "São Paulo"),
]
COMPANIES = {
    "empresa@adrenaline.dev": ("Maré Alta Aventuras", "Escola de surf, rafting e experiências na água e na natureza."),
    "empresa2@adrenaline.dev": ("Pico Vertical", "Escalada, skate e esportes urbanos na cidade e no interior."),
    "empresa3@adrenaline.dev": ("Arena Bairro a Bairro", "Espaços esportivos fictícios para partidas e treinos de bairro."),
}
# Atrações públicas usadas no catálogo do MVP.
# Tupla: nome, descrição, cidade, UF, esporte, preço numérico (opcional), texto de preço,
# abertura, fechamento, dias ISO, foto relativa.
PUBLIC_ATTRACTIONS = [
    ("Parque Gasper", "Parque de aventura em Bento Gonçalves com atividades como bungee jump e tirolesa. Consulte as condições de cada experiência antes de reservar.", "Bento Gonçalves", "RS", "Bungee jump", 250, "Bungee jump a partir de R$ 250 por pessoa", "09:00", "17:00", "2,3,4,5,6,7", "assets/imagens/parque-gasper.jpeg"),
    ("EcoaBrotas", "Experiência de rafting nas corredeiras de Brotas, com descida em grupo e acompanhamento de condutores.", "Brotas", "SP", "Rafting", 150, "Rafting a partir de R$ 150 por pessoa", "08:00", "17:00", "1,2,3,4,5,6,7", "assets/imagens/ecoabrotas.jpeg"),
    ("Parque Nacional da Serra dos Órgãos", "Área natural para trilhas e montanhismo, com opções de percursos para diferentes níveis de preparo.", "Teresópolis", "RJ", "Trekking", 0, "Entrada a partir de R$ 0 por pessoa", "07:00", "15:00", "2,3,4,5,6,7", "assets/imagens/serra-dos-orgaos.jpeg"),
    ("Rapel em Brotas", "Descida de rapel em cenário natural na região de Brotas. Consulte os requisitos e equipamentos necessários para a atividade.", "Brotas", "SP", "Rapel", 180, "Rapel a partir de R$ 180 por pessoa", "08:00", "17:00", "1,2,3,4,5,6,7", "assets/imagens/brotas-rapel.jpeg"),
    ("Itaúna — Surf", "Aulas de surf em Saquarema para quem quer aprender ou desenvolver sua prática no mar.", "Saquarema", "RJ", "Surf", 80, "Aulas a partir de R$ 80 por pessoa", "06:00", "16:00", "1,2,3,4,5,6,7", "assets/imagens/itauna-surf.jpeg"),
    ("Parque Nacional da Chapada Diamantina", "Trilhas e passeios pela Chapada Diamantina, entre grutas, rios, cachoeiras e paisagens de serra.", "Palmeiras", "BA", "Trekking", 200, "Passeios a partir de R$ 200 por pessoa", "06:00", "14:00", "1,2,3,4,5,6,7", "assets/imagens/chapada-diamantina.jpeg"),
    ("Pico Paraná", "Trilha e montanhismo em uma das principais montanhas do Paraná. Planeje a subida e confira as condições do percurso.", "Antonina", "PR", "Trekking", 0, "Acesso a partir de R$ 0 por pessoa", "04:00", "08:00", "1,2,3,4,5,6,7", "assets/imagens/pico-parana.jpeg"),
    ("Noronha Diver", "Mergulho em Fernando de Noronha para conhecer a vida marinha e as águas do arquipélago.", "Fernando de Noronha", "PE", "Mergulho", 600, "Mergulhos a partir de R$ 600 por pessoa", "07:00", "13:00", "1,2,3,4,5,6,7", "assets/imagens/noronha-diver.jpeg"),
    ("ScubaMinas", "Mergulho e atividades subaquáticas na região do Lago de Furnas, em São José da Barra.", "São José da Barra", "MG", "Mergulho", 1500, "Cursos a partir de R$ 1.500 por pessoa", "08:00", "16:00", "1,2,3,4,5,6,7", "assets/imagens/scubaminas.jpeg"),
    ("Passeio de Balão Boituva", "Passeio de balão em Boituva com saídas ao amanhecer, sujeito às condições meteorológicas.", "Boituva", "SP", "Balonismo", 450, "Voos a partir de R$ 450 por pessoa", "05:00", "08:00", "1,2,3,4,5,6,7", "assets/imagens/balao-boituva.jpeg"),
    ("Parque do Balonismo", "Espaço dedicado ao balonismo e à contemplação dos voos na região de Torres.", "Torres", "RS", "Balonismo", 0, "Entrada a partir de R$ 0 por pessoa", "09:00", "18:00", "1,2,3,4,5,6,7", "assets/imagens/parque-balonismo.jpeg"),
]

# Apenas estes locais fictícios antigos são apagados do banco durante a atualização.
# Locais criados depois pela própria equipe ou por empresas continuam preservados.
REMOVE_DEMO_LOCATION_NAMES = {
    "Maré Alta Surf School", "Corredeiras do Vale", "Vento Sul Kite Center",
    "Pico Vertical Climbing Gym", "Concreto Skate Park", "Céu Aberto Voo Livre",
    "Salto Alto Paraquedismo", "Quadra Escola Horizonte", "Arena Comunitária Campinas",
    "Quadra da Praça Central", "Centro Nacional de Paraquedismo", "Kitesurf em Jericoacoara",
    "Brasil Raft Park", "iFLY São Paulo", "Parque Nacional de Aparados da Serra",
    "QuadriTour", "Parque Estadual do Ibitipoca", "Morro do Pai Inácio", "Cachoeira do Tabuleiro",
}

DEMO_COMPANY_PASSWORD = "Empresa@123"
DEMO_PRODUCTS = [
    ("Prancha Flow 6'2", "Prancha ilustrativa para surf. Confira medidas e condições com o vendedor.", "Surf", 899.90, "assets/imagens/loja/prancha-flow-6-2.webp", 5),
    ("Kit de máscara e snorkel", "Kit ilustrativo para atividades aquáticas recreativas.", "Mergulho", 89.90, "assets/imagens/loja/kit-mascara-snorkel.webp", 12),
    ("Capacete de escalada", "Capacete ilustrativo. Para uso real, verifique ajuste, certificação e estado do equipamento.", "Escalada", 279.90, "assets/imagens/loja/capacete-escalada.jpg", 8),
    ("Mochila de trekking 35L", "Mochila ilustrativa para trilhas e caminhadas.", "Trekking", 199.90, "assets/imagens/loja/mochila-trekking-35l.jpg", 7),
    ("Colete para rafting", "Item ilustrativo. Para uso real, confirme tamanho, flutuabilidade e certificação com o operador.", "Rafting", 129.90, "assets/imagens/loja/colete-rafting.jpg", 10),
    ("Corda para rapel", "Produto demonstrativo. Equipamentos de segurança exigem certificação e inspeção profissional.", "Rapel", 399.90, "assets/imagens/loja/corda-rapel.jpg", 4),
    ("Bola de futebol", "Bola ilustrativa para partidas recreativas.", "Futebol", 79.90, "assets/imagens/loja/bola-futebol.webp", 20),
    ("Bola de vôlei", "Bola ilustrativa para treinos e partidas.", "Vôlei", 59.90, "assets/imagens/loja/bola-volei.jpg", 18),
    ("Bola de basquete", "Bola ilustrativa para treinos em quadra.", "Basquete", 89.90, "assets/imagens/loja/bola-basquete.webp", 15),
]


def _demo_slug(value):
    plain = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", plain).strip("-")[:48]


def _canonical_sport_name(name):
    """Normalize a variant into its general catalog modality."""
    slug = _demo_slug(name)
    alias = SPORT_ALIASES.get(slug)
    if alias:
        return alias
    # Handles long names whose normalized database slug is limited to 48 characters.
    for variant, canonical in SPORT_ALIASES.items():
        if len(variant) > 48 and _demo_slug(variant) == slug:
            return canonical
    return name


def _sport_category(name):
    slug = _demo_slug(_canonical_sport_name(name))
    table_games = ("xadrez", "damas", "bridge", "poker", "bilhar", "tenis-de-mesa", "dardos")
    court_games = (
        "futebol", "futebol-americano", "rugby", "basquete", "volei", "futevolei", "handebol",
        "queimada", "dodgeball", "corfebol", "hoquei", "lacrosse", "polo-aquatico", "beisebol",
        "softbol", "criquete", "ultimate-frisbee", "kin-ball", "tenis", "beach-tennis", "padel",
        "pickleball", "badminton", "squash", "racquetball", "frescobol", "peteca", "tamboreu",
    )
    if any(slug == term or slug.startswith(term + "-") for term in table_games):
        return "jogos-de-mesa"
    if any(slug == term or slug.startswith(term + "-") for term in court_games):
        return "jogos-de-quadra"
    adventures = (
        "surf", "bodyboard", "stand-up-paddle", "caiaque", "canoagem", "barco", "rafting", "mergulho",
        "nado", "natacao", "vela", "remo", "wakeboard", "esqui-aquatico", "jet-ski", "pesca",
        "trilha", "trekking", "travessia", "escalada", "rapel", "canyoning", "via-ferrata",
        "montanhismo", "mtb", "bmx", "skate", "patins", "ciclismo", "paraquedismo", "parapente",
        "asa-delta", "voo", "balonismo", "bungee", "tirolesa", "quadriciclo", "off-road", "buggy",
        "motocross", "kart", "rally", "supercross", "motovelocidade", "corrida-de-drones", "paintball",
        "airsoft", "laser-tag", "gel-blaster", "arvorismo", "circuito-ninja", "parque-de-trampolins",
        "obstaculos-suspensos", "parkour", "camping", "acampamento", "glamping", "expedicao", "caverna", "cachoeira",
        "safari", "observacao-de-animais", "turismo-de-aventura", "corridas-de-aventura", "esqui", "snowboard",
        "snowkite", "snowshoeing", "patinacao-no-gelo", "bobsled", "luge", "skeleton", "biatlo", "trilha-de-moto",
    )
    if any(slug == term or slug.startswith(term + "-") for term in adventures):
        return "aventuras"
    return "esportes-variados"


def _catalog_metadata(name, category_slug):
    slug = _demo_slug(name)
    water_terms = ("surf", "nado", "natacao", "mergulho", "caiaque", "canoagem", "rafting", "vela", "remo", "aquatico", "wakeboard")
    air_terms = ("paraqued", "parapente", "asa-delta", "voo", "balao", "aereo")
    environment = "water" if any(term in slug for term in water_terms) else ("air" if any(term in slug for term in air_terms) else "land")
    hard_words = ("paraqued", "alpin", "motocross", "escalada", "tiro-esportivo", "mergulho", "bungee", "rally", "boxe", "mma")
    easy_groups = ("boliche", "golfe", "damas", "xadrez", "bridge", "poker")
    difficulty = "hard" if any(word in slug for word in hard_words) else ("easy" if any(word in slug for word in easy_groups) else "medium")
    intensity = 5 if any(word in slug for word in ("paraqued", "bungee", "motocross", "rally", "escalada")) else 3
    modality = "group" if category_slug == "jogos-de-quadra" else "both"
    focus = "speed" if any(word in slug for word in ("motor", "kart", "corrida", "downhill", "bmx")) else "balanced"
    return difficulty, intensity, environment, focus, modality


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
        company = Company(owner_id=owner.id, name=(f"DEMO — {name}")[:150], verification_status="DEMO_VERIFIED",
                          description="Empresa fictícia para demonstração do Flowstate; não representa afiliação real.",
                          contact_email=email)
        db.session.add(company)
        db.session.flush()
    company.verification_status = "DEMO_VERIFIED"
    return company


def _get_or_create(model, defaults=None, **keys):
    obj = model.query.filter_by(**keys).first()
    if not obj:
        obj = model(**keys, **(defaults or {}))
        db.session.add(obj)
        db.session.flush()
    return obj


def _merge_existing_sport_aliases():
    """Consolidate saved variants without losing their locations, events or interests."""
    for duplicate in Sport.query.order_by(Sport.id).all():
        canonical_name = _canonical_sport_name(duplicate.name)
        if canonical_name == duplicate.name:
            continue
        canonical_slug = _demo_slug(canonical_name)
        canonical = Sport.query.filter_by(name=canonical_name).first()
        if canonical is None:
            canonical = Sport.query.filter_by(slug=canonical_slug).first()
        if canonical is None:
            duplicate.name = canonical_name
            duplicate.slug = canonical_slug
            db.session.flush()
            continue
        if canonical.id == duplicate.id:
            continue

        if not canonical.image_url and duplicate.image_url:
            canonical.image_url = duplicate.image_url
        if not canonical.description and duplicate.description:
            canonical.description = duplicate.description
        canonical.is_featured = canonical.is_featured or duplicate.is_featured

        for location in Location.query.filter(Location.sports.any(Sport.id == duplicate.id)).all():
            if canonical not in location.sports:
                location.sports.append(canonical)
            location.sports.remove(duplicate)
        for user in User.query.filter(User.interests.any(Sport.id == duplicate.id)).all():
            if canonical not in user.interests:
                user.interests.append(canonical)
            user.interests.remove(duplicate)
        for event in Event.query.filter_by(sport_id=duplicate.id).all():
            event.sport = canonical
        db.session.flush()
        db.session.delete(duplicate)
        db.session.flush()


def _t(hhmm):
    return time.fromisoformat(hhmm)


def _remove_legacy_demo_locations():
    locations = Location.query.filter(Location.name.in_(REMOVE_DEMO_LOCATION_NAMES)).all()
    if not locations:
        return

    location_ids = [location.id for location in locations]
    events = Event.query.filter(Event.location_id.in_(location_ids)).all()
    event_ids = [event.id for event in events]
    reservations = Reservation.query.filter(
        Reservation.location_id.in_(location_ids)
        | Reservation.event_id.in_(event_ids or [-1])
    ).all()
    reservation_ids = [reservation.id for reservation in reservations]

    for review in Review.query.filter(
        Review.location_id.in_(location_ids)
        | Review.reservation_id.in_(reservation_ids or [-1])
    ).all():
        db.session.delete(review)
    for reservation in reservations:
        db.session.delete(reservation)
    for event in events:
        db.session.delete(event)
    for location in locations:
        db.session.delete(location)
    db.session.flush()


def run_seed(reset=False, include_admin=True):
    if reset:
        for m in (Review, Notification, Reservation, Event, LocationPhoto):
            m.query.delete()
        db.session.execute(text("DELETE FROM location_sports"))
        Location.query.delete()
        db.session.commit()

    _remove_legacy_demo_locations()

    cats = {slug: _get_or_create(Category, {"name": n, "icon": i, "description": d}, slug=slug)
            for n, slug, i, d in CATEGORIES}
    _merge_existing_sport_aliases()
    sports = {}
    sports_by_slug = {}
    # Reconstrói as relações para manter o seed repetível e migrar o catálogo antigo.
    db.session.execute(text("DELETE FROM sport_categories"))
    db.session.expire_all()
    for name, cat, desc, diff, inten, env, focus, mod, feat, img in SPORTS:
        canonical_name = _canonical_sport_name(name)
        primary_slug = _sport_category(canonical_name)
        canonical_slug = _demo_slug(canonical_name)
        sport = sports_by_slug.get(canonical_slug)
        if sport is None:
            sport = _get_or_create(Sport, dict(name=canonical_name, category_id=cats[primary_slug].id,
                                               description=desc, difficulty=diff, intensity=inten,
                                               environment=env, focus=focus, modality=mod,
                                               is_featured=feat, image_url=img), slug=canonical_slug)
            sports_by_slug[canonical_slug] = sport
        # Preenche imagens/campos editoriais que estavam ausentes em bancos já populados.
        if not sport.image_url:
            sport.image_url = img
        sport.category_id = cats[primary_slug].id
        sports[name] = sport
        sports[canonical_name] = sport

    # O nome geral recebe todos os locais e vínculos das versões específicas do catálogo.
    for section, name in CATALOG_ITEMS:
        canonical_name = _canonical_sport_name(name)
        slug = _demo_slug(canonical_name)
        category_slug = _sport_category(canonical_name)
        sport = sports_by_slug.get(slug)
        if sport is None:
            difficulty, intensity, environment, focus, modality = _catalog_metadata(canonical_name, category_slug)
            sport = _get_or_create(Sport, {
                "name": canonical_name, "category_id": cats[category_slug].id,
                "description": f"Encontre locais, aulas e atividades de {canonical_name} para praticar com a estrutura adequada.",
                "difficulty": difficulty, "intensity": intensity, "environment": environment,
                "focus": focus, "modality": modality, "is_featured": False,
            }, slug=slug)
            sports_by_slug[slug] = sport
        elif not sport.image_url:
            difficulty, intensity, environment, focus, modality = _catalog_metadata(canonical_name, category_slug)
            sport.environment, sport.difficulty = environment, difficulty
            sport.intensity, sport.focus, sport.modality = intensity, focus, modality
        sport.name = canonical_name
        sport.category_id = cats[category_slug].id
        sports[name] = sport
        sports[canonical_name] = sport
        if cats[category_slug] not in sport.categories:
            sport.categories.append(cats[category_slug])

    # Conteúdo criado por administradores em categorias antigas continua acessível no novo catálogo.
    for sport in Sport.query.all():
        if sport.category_id not in {category.id for category in cats.values()}:
            category = cats[_sport_category(sport.name)]
            sport.category = category
            if category not in sport.categories:
                sport.categories.append(category)
        if sport.category not in sport.categories:
            sport.categories.append(sport.category)
    for old_category in Category.query.filter(~Category.slug.in_(list(cats))).all():
        db.session.delete(old_category)

    # Imagens são reservadas para os locais; modalidades ficam sem foto no catálogo.
    for sport in Sport.query.all():
        sport.image_url = None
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
        companies[email] = _get_or_create(Company, {"name": name, "description": desc, "contact_email": email,
                                                     "verification_status": "DEMO_VERIFIED"},
                                          owner_id=users[email].id)
        companies[email].verification_status = "DEMO_VERIFIED"

    # Catálogo e estoque fictícios para a demonstração do marketplace.
    for name, description, category, price, image, stock in DEMO_PRODUCTS:
        product = Product.query.filter_by(name=name).first()
        if not product:
            db.session.add(Product(company_id=companies["empresa3@adrenaline.dev"].id, name=name,
                                   description=description, category=category, price=price,
                                   image_url=image, stock=stock, is_active=True))
        else:
            # Keep the demo catalog current without resetting stock managed in the database.
            product.description = description
            product.category = category
            product.price = price
            product.image_url = image

    for name, desc, city, uf, sport_name, price, price_note, op, cl, days, photo in PUBLIC_ATTRACTIONS:
        loc = Location.query.filter_by(name=name).first()
        if not loc:
            loc = Location(name=name, company_id=None, description=desc, address=None, city=city, state=uf,
                           latitude=None, longitude=None, avg_price=price, price_note=price_note,
                           opening_time=_t(op), closing_time=_t(cl), open_days=days,
                           capacity=8, slot_minutes=60, accepts_reservations=True, is_active=True)
            db.session.add(loc)
            db.session.flush()
        else:
            loc.description, loc.city, loc.state = desc, city, uf
            loc.address = loc.latitude = loc.longitude = None
            loc.avg_price, loc.price_note = price, price_note
            loc.opening_time, loc.closing_time = _t(op), _t(cl)
            loc.open_days, loc.capacity, loc.slot_minutes = days, 8, 60
            loc.accepts_reservations, loc.is_active = True, True
        loc.sports = [sports[sport_name]]
        loc.photos = ([LocationPhoto(url=photo, alt=f"{name} — {sport_name}", position=0)] if photo else [])
        loc.company_id = _demo_company_for(name, city, uf).id
        # The seeded catalogue is fictional: every listing accepts demo reservations.
        loc.accepts_reservations = True

    # In the TCC demo every active location can be reserved. Fill only missing
    # scheduling data so pre-existing/company-created listings also have slots.
    for loc in Location.query.filter_by(is_active=True).all():
        loc.accepts_reservations = True
        if loc.avg_price is None:
            loc.avg_price = 0
        if not loc.price_note:
            loc.price_note = "Gratuito" if loc.avg_price == 0 else f"A partir de R$ {loc.avg_price}"
        if not loc.opening_time:
            loc.opening_time = _t("08:00")
        if not loc.closing_time:
            loc.closing_time = _t("18:00")
        if not loc.open_days:
            loc.open_days = "1,2,3,4,5,6,7"
        if not loc.capacity:
            loc.capacity = 8
        if not loc.slot_minutes:
            loc.slot_minutes = 60
    db.session.commit()
