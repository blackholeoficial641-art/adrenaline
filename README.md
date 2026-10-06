# ADRENALINE — plataforma de esportes radicais, locais, eventos e reservas

Descubra esportes → pesquise locais/eventos → **reserve** → viva → **avalie**.
Projeto acadêmico (TCC). Esta é a **primeira versão funcional (MVP)**: base full-stack organizada para evoluir.

## Estado real desta entrega (leia primeiro)

| Item | Situação |
|---|---|
| Backend Flask, modelos, serviços, rotas, seed, migration | Implementado |
| Frontend (SPA em JS puro, identidade do protótipo) | Implementado |
| **Suíte pytest** (`backend/tests`, 27 testes) | Instalação e testes já executados pelo usuário. Esta alteração de catálogo ainda precisa entrar no próximo ciclo de validação |
| Contrato frontend ↔ backend | Verbos/URLs dos ~38 endpoints conferidos; campos JSON conferidos contra `schemas/serializers.py` |
| Frontend em navegador (Chrome headless, API simulada) | 15 rotas × desktop/mobile abrem **sem erro de JavaScript** e sem overflow horizontal. **Não substitui** o teste com a API real |
| API + MySQL reais, `flask db upgrade`/`flask db check` | **Ainda não validados** — rode os passos abaixo na sua máquina |
| Controle de vagas sob concorrência | `SELECT … FOR UPDATE`; a prova prática exige MySQL: `scripts/concurrency_check.py` |
| Hospedagem de demonstração | Dockerfile pronto para Railway; o Flask serve frontend e API no mesmo domínio, e aplica migrations/seed sem criar admin por padrão |
| Mapa | Leaflet + OpenStreetMap, sem chave; precisa de internet (CDN + tiles). Não exercitado offline |
| E-mail real | Implementado; exige SMTP (por padrão apenas loga no terminal) |
| Imagens das atrações | 11 fotos adicionadas em `frontend/assets/imagens`; imagem de referência do card não é usada como foto de local |
| Atrações coletadas | Cadastradas pelo seed com empresa/conta DEMO fictícia associada; permanecem sem reserva até validação de um operador real |
| Login social | OAuth Google e GitHub implementado; requer criar aplicativos nos provedores e preencher as chaves no `.env` |

> Se algo falhar na primeira execução com MySQL, rode `pytest -v` primeiro e depois `flask db check`: eles apontam o local exato.

## Stack
Backend: Python 3.11+, Flask 3, Flask-SQLAlchemy/SQLAlchemy 2, Flask-Migrate (Alembic), Flask-JWT-Extended, Flask-CORS, PyMySQL, MySQL 8.
Frontend: HTML/CSS/JS (ES modules, sem build, sem framework), Leaflet via CDN.

## Instalação

### 1. Banco (MySQL 8)
```sql
CREATE DATABASE adrenaline CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'adrenaline'@'localhost' IDENTIFIED BY 'TROQUE_ESTA_SENHA';
GRANT ALL PRIVILEGES ON adrenaline.* TO 'adrenaline'@'localhost';
```

### 2. Backend
```bash
cd backend
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
copy .env.example .env      # Windows (Linux/macOS: cp). Edite: SECRET_KEY, JWT_SECRET_KEY, DATABASE_URL
flask --app run.py db upgrade  # aplica as migrations (inclui OAuth)
flask --app run.py seed        # dados de desenvolvimento (idempotente; --reset recria os de domínio)
flask --app run.py run         # http://127.0.0.1:5000  (ou: python run.py)
```
Gerar segredos: `python -c "import secrets; print(secrets.token_urlsafe(48))"`.
Confira se a migration bate com os modelos: `flask --app run.py db check` (não deve apontar diferenças).

### 3. Frontend
```bash
cd frontend
python -m http.server 5173   # abra http://localhost:5173
```
A API é esperada em `http://<mesmo host>:5000/api`. Para outro endereço, defina antes do `main.js`:
`window.ADRENALINE_CONFIG = { API_BASE: "https://minha-api/api" }` e inclua a origem em `CORS_ORIGINS`.
As imagens enviadas para as atrações estão em `frontend/assets/imagens/`. As imagens antigas do protótipo (`hero.jpg`, `surf.jpg`, `skate.jpg`, `climbing.jpg`) ainda podem ser adicionadas; até lá, o site usa o fallback laranja/emoji nessas áreas.

### Backend local sem MySQL (SQLite)

Para desenvolver e navegar pelo app sem iniciar o MySQL, use o servidor SQLite de desenvolvimento. Ele cria um banco local em `backend/instance/adrenaline-local.db` e carrega o seed na primeira inicialização:

```powershell
cd backend
.\.venv\Scripts\python.exe run_sqlite.py
```

O frontend continua usando `http://localhost:5000/api`. Este modo é apenas para desenvolvimento: SQLite não valida as travas concorrentes das reservas e `db.create_all()` não substitui as migrations aplicadas no ambiente MySQL.

### Hospedagem de demonstração (Railway)

O `Dockerfile` na raiz serve a SPA e a API pelo mesmo domínio, aguarda o MySQL, aplica migrations e executa o seed idempotente sem criar o administrador de demonstração. O seed é destinado ao TCC e popula dados fictícios; não conecte a hospedagem ao banco MySQL local.

1. Crie um repositório GitHub para esta pasta (`adr`) e envie o projeto. O `.gitignore` e `.dockerignore` excluem o `.env`, o ambiente virtual e o banco local.
2. No Railway, crie um projeto a partir desse repositório e adicione um serviço **MySQL** ao mesmo projeto. A raiz do serviço web deve ser a raiz do repositório, onde está o `Dockerfile`.
3. No serviço web, configure as variáveis `DATABASE_URL=${{MySQL.MYSQL_URL}}`, `SECRET_KEY`, `JWT_SECRET_KEY`, `FRONTEND_URL`, `CORS_ORIGINS`, `BEHIND_PROXY=true` e as quatro credenciais OAuth. Use o nome exato do serviço no lugar de `MySQL` se você o renomear. Gere novos segredos para `SECRET_KEY` e `JWT_SECRET_KEY`; não use valores do `.env.example`.
4. Gere um domínio público para o serviço web. Configure `FRONTEND_URL` e `CORS_ORIGINS` com a origem HTTPS desse domínio.
5. Atualize no Google e GitHub os callbacks para `https://SEU-DOMINIO/api/auth/oauth/google/callback` e `https://SEU-DOMINIO/api/auth/oauth/github/callback`. Mantenha Client IDs e segredos como variáveis do Railway, nunca no código.
6. Aguarde o deploy e abra a URL pública. Se o projeto Google estiver em teste, adicione os endereços dos avaliadores como test users.

Railway documenta o serviço MySQL e a configuração de serviços publicamente acessíveis em [MySQL](https://docs.railway.com/databases/mysql) e [domínios públicos](https://docs.railway.com/networking/public-networking). Os custos e limites dependem do plano da conta; verifique-os antes de criar serviços.

### 4. Testes
```bash
cd backend && pytest -v                 # SQLite em memória (não toca no MySQL)
python scripts/concurrency_check.py     # com a API + MySQL no ar: prova a disputa pela última vaga
```

## Credenciais de teste (criadas por `flask seed`; **apenas desenvolvimento**)
| Perfil | E-mail | Senha |
|---|---|---|
| Usuário | usuario@adrenaline.dev | Usuario@123 |
| Usuário 2 | usuario2@adrenaline.dev | Usuario@123 |
| Empresa (Maré Alta: Ubatuba, Brotas, Florianópolis) | empresa@adrenaline.dev | Empresa@123 |
| Empresa 2 (Pico Vertical: SP, Boituva, S. Bento) | empresa2@adrenaline.dev | Empresa@123 |
| Admin | admin@adrenaline.dev | Admin@123 |

O usuário comum já tem 3 experiências **concluídas** sem avaliação (para testar o fluxo de avaliação).
Admins não são criados pela API pública: `flask create-admin email@exemplo.com`.

O seed também cria uma conta fictícia de empresa para cada atração editorial e vincula o cadastro do local a essa conta. O e-mail segue `demo-<slug-do-local>@adrenaline.test` e a senha é `Empresa@123`. Exemplo: `demo-parque-gasper@adrenaline.test`. São contas compartilhadas, com e-mails de demonstração que não recebem mensagens; não use nem publique esses acessos em produção. A associação existe para demonstrar o painel de empresas e não confirma parceria ou certificação dos locais.

## Login com Google e GitHub (opcional)

1. Crie um OAuth Client no Google e um OAuth App no GitHub. Configure em ambos o callback correspondente:
   - Google: `http://127.0.0.1:5000/api/auth/oauth/google/callback`
   - GitHub: `http://127.0.0.1:5000/api/auth/oauth/github/callback`
2. Cole os IDs e segredos localmente em `backend/.env` (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`). Não envie esses valores por chat nem os versione.
3. Use o mesmo host no endereço da API e no `FRONTEND_URL`. Se abriu o frontend em `http://127.0.0.1:5173`, configure `FRONTEND_URL=http://127.0.0.1:5173`.
4. Com o ambiente virtual ativo, dentro de `backend`, instale `requirements-dev.txt` e execute `flask --app run.py db upgrade` e `flask --app run.py seed`. A migration adiciona as tabelas OAuth; o seed cria/atualiza as contas fictícias sem apagar os dados existentes.

O login cria uma conta comum na primeira entrada, ou associa o provedor a uma conta existente quando o provedor confirma o mesmo e-mail. O provedor deve informar e-mail verificado. As reservas continuam desativadas para as atrações DEMO.

## Variáveis de ambiente (`backend/.env`)
`SECRET_KEY`, `JWT_SECRET_KEY` (obrigatórias), `DATABASE_URL` (obrigatória), `JWT_ACCESS_HOURS`, `CORS_ORIGINS`, `TIMEZONE`,
`CANCELLATION_WINDOW_HOURS` (24), `COMPLETION_GRACE_HOURS` (2), `MAIL_BACKEND` (`console`|`smtp`), `MAIL_SERVER`, `MAIL_PORT`,
`MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_USE_TLS`, `MAIL_DEFAULT_SENDER`, `FRONTEND_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`. Nunca versione o `.env`.

## Regras de negócio
- **Reserva**: local + data + horário + pessoas (ou evento + pessoas). Capacidade do local é **por horário**; do evento, total. Atrações editoriais sem empresa e sem reserva aparecem no catálogo, mas não aceitam reservas.
  Vagas ocupadas = soma de `party_size` das reservas `PENDING`+`CONFIRMED`. Reserva nasce `CONFIRMED` (aprovação manual fica para depois).
  Ex.: 30 vagas, 25 ocupadas, pedido de 4 → aceita; 28 ocupadas → recusa com `409 insufficient_capacity` e `available`.
- **Concorrência**: a criação trava a linha do Evento/Local (`SELECT … FOR UPDATE`), soma, e só então insere, tudo numa transação,
  com isolamento `READ COMMITTED` (configurado em `config.py`). Requisições simultâneas pela última vaga são serializadas pelo InnoDB.
- **Também recusa**: horário passado/fora do funcionamento/fora da grade de `slot_minutes`, reserva ativa duplicada do mesmo usuário no mesmo horário, evento cancelado/iniciado, contas que não sejam `USER`.
- **Cancelamento**: usuário cancela `PENDING/CONFIRMED` até **24 h antes** (configurável). Empresa cancela qualquer reserva ativa dos seus locais. Sem regras financeiras.
- **Conclusão**: `CONFIRMED` vira `COMPLETED` automaticamente 2 h após o início (execução preguiçosa em listagens/avaliação; vira job agendado no futuro) ou manualmente pela empresa.
- **Avaliação**: só de reserva própria `COMPLETED`, uma por reserva (`UNIQUE`), nota 1–5 (validação + `CHECK` no banco).
- **Cancelar evento** (empresa): cancela todas as reservas, notifica participantes e envia e-mail. Capacidade não pode ficar abaixo do já reservado.
- **Permissões**: papel lido do banco a cada requisição (nunca do cliente); `company_id` vem da sessão, nunca do payload; recursos de outra empresa/usuário respondem **404** (não vazam existência). Atrações editoriais ficam sem `company_id` até serem reivindicadas/validadas por operador.
- **Notas**: calculadas somente a partir das avaliações de usuários após reservas concluídas; notas de outras plataformas não são importadas.
- **Quiz**: 4 perguntas; pontuação transparente (ambiente 4 + foco 3 + formato 2 + adrenalina até 3 = 12) sobre atributos do esporte. Sem IA.

## API (resumo)
Erros: `{"error": {"code","message","fields?"}}`. Listas: `{"items": [...], "meta": {page,per_page,total,pages}}`. Auth: `Authorization: Bearer <JWT>`.

| Área | Endpoints |
|---|---|
| Auth | `POST /api/auth/register` · `POST /api/auth/login` · `GET /api/auth/me` · `GET /api/auth/oauth/providers` · `GET /api/auth/oauth/{google\|github}` · `POST /api/auth/oauth/exchange` |
| Perfil | `GET/PATCH /api/users/me` · `GET /api/users/me/reviews` |
| Catálogo | `GET /api/categories[/id]` · `GET /api/sports[/id]` (`?category=&featured=1&q=`) |
| Locais | `GET /api/locations` (`q city sport category min_price max_price min_rating sort page`) · `/{id}` · `/{id}/reviews` · `/{id}/availability?date=` |
| Eventos | `GET /api/events` (`q city sport location date_from date_to upcoming`) · `/{id}` |
| Busca / Quiz | `GET /api/search?q=&type=` · `GET /api/quiz/questions` · `POST /api/quiz/recommend` |
| Reservas | `POST /api/reservations` · `GET /api/reservations` (`status reviewable location_id`) · `/{id}` · `PATCH /{id}/cancel` |
| Avaliações | `POST /api/reviews` |
| Notificações | `GET /api/notifications` · `PATCH /{id}/read` · `PATCH /read-all` |
| Empresa | `GET/PATCH /api/company/profile` · `/dashboard` · `GET/POST /locations` · `PATCH /locations/{id}` · `GET/POST /events` · `PATCH /events/{id}` · `GET /reservations` · `PATCH /reservations/{id}/cancel\|complete` · `GET /reviews` |
| Admin (base) | `GET /api/admin/stats` · `/users` · `PATCH /users/{id}` · `POST /categories` · `POST /sports` |
| Saúde | `GET /api/health` |

## Telas (rotas por hash, ex.: `http://localhost:5173/#/locais/1`)
`/` · `/login` · `/cadastro` · `/esportes` · `/esportes/:id` · `/locais` · `/locais/:id` · `/eventos` · `/eventos/:id` · `/pesquisa` (`/explorar`) · `/mapa` · `/quiz` ·
`/perfil` · `/minhas-reservas` · `/notificacoes` · `/empresa` · `/empresa/local` · `/empresa/reservas` · `/empresa/eventos` · `/empresa/avaliacoes`.
Rotas privadas redirecionam ao login (com retorno) e papéis errados veem "Acesso não autorizado". Todas têm estados de carregamento, vazio, erro, sucesso (toasts) e 404.

## Estrutura
```
backend/
  app/ (config, extensions, errors, seed) · models/ · routes/ (blueprints finos) · services/ (regras de negócio)
  schemas/serializers.py · utils/ (auth, validação, paginação, tempo) · templates/email/
  migrations/ (Alembic) · tests/ · scripts/concurrency_check.py
frontend/
  index.html · css/base.css (CSS original do protótipo; única alteração: caminhos das imagens `../assets/`) · css/app.css (camada do app)
  js/ main · router · api · auth · session · utils · components/ (layout, ui, cards, map) · pages/*
```

## Decisões arquiteturais
- **Flask em camadas**: rotas só orquestram; regras em `services/`; serialização em `schemas/`.
- **Strings em vez de ENUM de banco** para status/papel: adicionar `REFUNDED`/`NO_SHOW` não exige migration.
- **Horários locais "naive"** (relógio de parede do local, `TIMEZONE`); auditoria em UTC com sufixo `Z`.
- **Hash routing** no frontend: funciona em qualquer servidor estático. Para URLs limpas, trocar por History API + fallback do servidor.
- **JS puro sem build**: simples de manter; `html```escapa tudo por padrão (proteção contra XSS).
- **JWT em localStorage** (simples no MVP, exposto a XSS). Em produção: cookie `HttpOnly` + CSRF, CSP, refresh token e rate limit no login.
- **Preparado para a Fase 2** (Post, Comment, Like, Follow, Achievement, Recommendation): novos modelos/blueprints independentes; `NotificationType.ACHIEVEMENT` já reservado.

## Limitações conhecidas / não implementado
- Posts, fotos de usuário enviadas, curtidas, comentários, seguidores, conquistas, recomendações avançadas, marketplace, IA (Fase 2/3 — fora do escopo).
- Upload de arquivos: fotos de local/perfil/evento são **URLs** ou caminhos em `assets/imagens/`.
- Pagamentos/reembolso; aprovação manual de reservas (`PENDING` existe, mas hoje reserva já nasce confirmada).
- Troca/recuperação de senha, verificação de e-mail, refresh token, rate limiting, painel admin (só a API-base).
- Busca por distância/data de disponibilidade (a query composável em `location_service.py` é o ponto de extensão).
- Marcação de reservas concluídas é preguiçosa (sem job agendado); e-mails são síncronos (sem fila).
- Interface de edição do perfil da empresa (a API `PATCH /company/profile` existe).
- Mapa depende de internet (CDN Leaflet + tiles OSM). Para provedor com chave, ajuste `MAP` em `js/config.js` via `window.ADRENALINE_CONFIG` (a chave não deve ir para o repositório).
- Atrações editoriais sem coordenadas confirmadas aparecem em listas, mas não recebem marcador no mapa; horários desconhecidos aparecem como “Horário não informado”. Confira valores e horários com operadores antes de habilitar reservas.
- Comissões, pagamentos, planos de destaque, Flowstate Premium, publicidade e marketplace seguem como ideias de negócio para fases futuras; ainda não há cobrança integrada.
