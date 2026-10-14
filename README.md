# Adrenaline

Plataforma web acadêmica para descobrir esportes e atividades, encontrar locais, consultar eventos, reservar horários, comprar itens esportivos e avaliar experiências. O sistema também tem área para empresas, quiz de recomendação, mapa e tema escuro.

> **Projeto de TCC:** horários, disponibilidade, catálogo, reservas, pedidos e pagamentos fazem parte de uma demonstração. O checkout não se conecta a banco, operadora de cartão, Pix ou boleto real; nenhuma cobrança é processada. Não use dados reais de cartão, documentos ou senhas de produção.

## Índice

- [Tecnologias](#tecnologias)
- [Como o código está organizado](#como-o-código-está-organizado)
- [Como funciona cada fluxo](#como-funciona-cada-fluxo)
- [Rodar no VS Code no Windows](#rodar-no-vs-code-no-windows)
- [Banco de dados e migrations](#banco-de-dados-e-migrations)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [Login Google e GitHub](#login-google-e-github)
- [Publicação no Railway](#publicação-no-railway)
- [Rotas da interface e API](#rotas-da-interface-e-api)
- [Dados de demonstração](#dados-de-demonstração)
- [Limitações conhecidas](#limitações-conhecidas)

## Tecnologias

### Back-end

- Python 3.12 (a mesma versão usada no `Dockerfile`).
- Flask 3: servidor HTTP, rotas e API JSON.
- Flask-SQLAlchemy e SQLAlchemy 2: modelos e acesso ao banco.
- Flask-Migrate e Alembic: versões e alterações do esquema do banco.
- Flask-JWT-Extended: autenticação da API com tokens JWT.
- Flask-CORS: configuração de origens permitidas.
- PyMySQL: conexão Python com MySQL.
- Authlib e Requests: login OAuth com Google e GitHub.
- python-dotenv: leitura do arquivo local `.env`.
- Gunicorn: servidor de aplicação usado na hospedagem.

### Front-end

- HTML, CSS e JavaScript moderno com ES Modules.
- Aplicação de página única (SPA), com navegação por hash, por exemplo `/#/locais`.
- Não usa framework JavaScript nem etapa de build: não precisa de `npm install`.
- Leaflet e OpenStreetMap para o mapa; as bibliotecas e os mapas precisam de internet.

### Serviços externos

- MySQL no Railway para o banco publicado; SQLite opcional para desenvolvimento local.
- Google e GitHub apenas para autenticação OAuth, quando configurados.
- OpenStreetMap/Leaflet para mapas.
- Railway para publicar o contêiner configurado pelo `Dockerfile`.

## Como o código está organizado

```text
adr/
├── Dockerfile                  # imagem e comando de inicialização no Railway
├── README.md                   # este guia
├── backend/
│   ├── run.py                  # cria a aplicação Flask
│   ├── run_sqlite.py           # servidor de desenvolvimento com banco SQLite
│   ├── wait_for_db.py          # espera o MySQL responder antes do deploy
│   ├── requirements.txt        # bibliotecas de execução
│   ├── requirements-dev.txt    # bibliotecas de execução + pytest
│   ├── .env.example            # modelo das configurações locais
│   ├── app/
│   │   ├── __init__.py         # configura extensões, rotas e comandos Flask
│   │   ├── config.py           # lê e valida configurações/segredos
│   │   ├── extensions.py       # cria db, migrate, jwt e cors
│   │   ├── errors.py           # converte erros em respostas JSON padronizadas
│   │   ├── models/             # tabelas e relacionamentos SQLAlchemy
│   │   ├── routes/             # endpoints HTTP organizados por assunto
│   │   ├── services/           # regras de negócio chamadas pelas rotas
│   │   ├── schemas/             # serialização de objetos para JSON
│   │   ├── utils/              # autenticação, validação, tempo e paginação
│   │   ├── templates/email/    # modelos de e-mail
│   │   ├── catalog_data.py     # lista base de categorias e modalidades
│   │   └── seed.py             # dados de demonstração e atualização do catálogo
│   ├── migrations/             # histórico de migrations Alembic
│   ├── tests/                  # testes automatizados existentes
│   └── scripts/                # ferramentas auxiliares, incluindo concorrência
└── frontend/
    ├── index.html              # página HTML que carrega a aplicação
    ├── css/                    # estilos base e estilos da aplicação
    ├── js/
    │   ├── main.js             # registra rotas e inicia a SPA
    │   ├── router.js           # navegação por hash e controle de acesso às telas
    │   ├── api.js               # chamadas HTTP e tratamento de erros
    │   ├── auth.js              # estado do usuário e ações de login
    │   ├── session.js           # token de autenticação no navegador
    │   ├── config.js            # endereço da API e configuração do mapa
    │   ├── components/          # navegação, cartões, formulários, mapa e pagamento
    │   └── pages/               # uma página/módulo por área do produto
    └── assets/imagens/          # fotos fornecidas e imagens locais do catálogo/loja
```

### Responsabilidade das partes principais

- **`backend/run.py` e `app/__init__.py`:** criam a aplicação Flask, registram as extensões e os blueprints da API. O Flask também entrega os arquivos do front-end no mesmo domínio quando publicado.
- **`app/routes/`:** recebe a requisição, verifica acesso, chama o serviço necessário e devolve JSON. A regra central de reservas, por exemplo, não fica concentrada na página do navegador.
- **`app/services/`:** implementa ações como autenticar, criar/reservar/cancelar, calcular disponibilidade, enviar notificações, avaliar e buscar recomendações.
- **`app/models/`:** descreve as tabelas. Entre os modelos estão `User`, `Company`, `Category`, `Sport`, `Location`, `Event`, `Reservation`, `Review`, `Notification`, `Product` e os modelos do pedido da loja.
- **`app/schemas/serializers.py`:** decide quais campos de modelos são devolvidos para o front-end.
- **`app/seed.py` e `app/catalog_data.py`:** preparam os registros de demonstração; o seed pode ser repetido sem recriar o banco do zero.
- **`backend/migrations/versions/`:** registra alterações incrementais no esquema. A migration mais recente usa o ID `0007_catalog_filters`; o nome do arquivo pode ser mais longo que esse ID.
- **`frontend/js/main.js`:** associa endereços como `/locais/:id` ao módulo que desenha aquela página.
- **`frontend/js/pages/`:** apresenta a interface e conecta os controles à API. Exemplos: `locations.js` para locais e reservas, `events.js` para eventos, `marketplace.js` para loja e `payment.js` para checkout.
- **`frontend/js/components/payment-methods.js`:** mostra a escolha de Pix, boleto, Visa e Mastercard dentro do formulário de reserva/ingresso e mantém a seleção durante o checkout.
- **`frontend/js/api.js`:** adiciona o token de autenticação às chamadas e transforma respostas de erro em mensagens que a interface consegue exibir.
- **`frontend/js/components/ui.js` e `utils.js`:** reúnem campos, estados vazios/carregando, mensagens, formatação e escape de texto.

### Como os dados se relacionam

- Um `User` pode ter papel de cliente, empresa ou administrador. Um usuário de empresa é associado a um `Company`.
- `Category` agrupa `Sport`; uma modalidade pode estar relacionada a mais de uma categoria. Usuários e locais também guardam suas modalidades de interesse/atividade.
- Um `Company` pode cadastrar `Location` e `Event`. Um local tem fotos, modalidades, horários, capacidade e reservas.
- Uma `Reservation` pertence a um usuário e a um local; quando é ingresso, também aponta para um evento. `party_size` representa pessoas ou ingressos. Reservas ativas (`PENDING` e `CONFIRMED`) ocupam capacidade.
- Uma `Review` se relaciona à reserva concluída que está avaliando. `Notification` pertence ao usuário que deve recebê-la.
- `Product` pertence à empresa vendedora. `ProductOrder` pertence ao comprador e possui linhas `ProductOrderItem`, que guardam quantidade e preço registrado no pedido.
- `OAuthAccount` associa a conta interna à identidade retornada pelo Google ou GitHub; não armazena a senha desses provedores.

## Como funciona cada fluxo

### Navegação e chamadas da API

1. `index.html` carrega `js/main.js`.
2. `main.js` registra as telas no `router.js`.
3. O roteador lê o trecho após `#` e carrega a página correspondente.
4. A página chama `api.js`, que envia uma requisição para `/api/...`.
5. O blueprint da rota no Flask chama um serviço, consulta/altera os modelos e devolve JSON.

As listas geralmente respondem com `items` e paginação em `meta`. Os erros usam o formato `{"error":{"code":"...","message":"..."}}`.

### Reservas de locais e ingressos de eventos

1. Na página do local, a pessoa escolhe data, horário, número de participantes e método de pagamento. No evento, escolhe número de ingressos e método.
2. O front-end salva o pedido pendente na `sessionStorage` da aba e abre a etapa de revisão do checkout. O botão da reserva/evento é **Comprar**.
3. A revisão encaminha para a página do método escolhido. Pix e boleto exibem dados gerados para apresentação; Visa/Mastercard usam cartões de demonstração aceitos pelo protótipo.
4. Ao concluir, `payment.js` chama `POST /api/reservations`; o back-end valida horário/vagas, grava a reserva e notifica as partes. Em compras da loja, chama `POST /api/marketplace/orders`.
5. A página de confirmação mostra o resultado e leva para Minhas reservas ou Loja.

O método escolhido no front-end pode ser `VISA` ou `MASTERCARD`, mas o back-end registra ambos como `CARD`. O back-end valida novamente disponibilidade e capacidade no momento de gravar; o número de vagas exibido na página pode mudar enquanto a pessoa está no checkout.

### Loja

`marketplace.js` carrega produtos da API e administra a sacola no navegador. `payment.js` reutiliza as telas de checkout. Ao finalizar, o back-end confere estoque, reduz as quantidades e registra o pedido.

### Login e perfis

O login por e-mail e senha usa hash de senha no banco e devolve JWT. O navegador guarda o token em `sessionStorage` e `api.js` o envia no cabeçalho `Authorization: Bearer ...`. Há papéis `USER`, `COMPANY` e `ADMIN`; as rotas protegidas conferem o papel no back-end. Google e GitHub são opcionais e só aparecem quando suas credenciais estão configuradas.

### Quiz, pesquisa e mapa

- O quiz pontua os atributos das modalidades com regras definidas em `quiz_service.py`; não usa IA.
- Pesquisa combina resultados de esportes, locais e eventos.
- A disponibilidade de horários é consultada pela API. O mapa usa Leaflet e tiles do OpenStreetMap, então requer conexão com a internet.

### Área da empresa

A área permite consultar e manter dados da empresa, locais, eventos, reservas e avaliações. O assistente de agenda apresenta indicações/regras para organizar a agenda; não é um robô de IA e não altera reservas sozinho. A verificação documental desta versão é apenas uma tela de demonstração.

## Rodar no VS Code no Windows

Abra o projeto `adr` no VS Code. O back-end e o front-end são executados em **dois terminais separados**, que devem permanecer abertos.

### Back-end com MySQL local

Primeiro, no MySQL Workbench, crie um banco e um usuário local. Exemplo:

```sql
CREATE DATABASE adrenaline CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'adrenaline'@'localhost' IDENTIFIED BY 'ESCOLHA_UMA_SENHA';
GRANT ALL PRIVILEGES ON adrenaline.* TO 'adrenaline'@'localhost';
```

No primeiro uso, no terminal PowerShell do VS Code:

```powershell
cd "C:\Users\carli\Downloads\adrenaline_atualizado\adr\backend"
py -3.12 -m venv .venv
Copy-Item .env.example .env
& ".\.venv\Scripts\python.exe" -m pip install -r requirements-dev.txt
```

Edite `backend/.env` com a senha do usuário MySQL, gerando também `SECRET_KEY` e `JWT_SECRET_KEY` próprios. Depois, inicie o back-end:

```powershell
cd "C:\Users\carli\Downloads\adrenaline_atualizado\adr\backend"
& ".\.venv\Scripts\python.exe" -m flask --app run.py db upgrade
& ".\.venv\Scripts\python.exe" -m flask --app run.py seed
& ".\.venv\Scripts\python.exe" -m flask --app run.py run --host 127.0.0.1 --port 5000
```

As duas primeiras linhas são necessárias na primeira instalação ou quando houver novas migrations/dados de seed; depois, para ligar o servidor, basta a última linha.
Se a senha MySQL tiver caracteres reservados em URLs (por exemplo `@`, `#` ou `%`), converta esses caracteres para percent-encoding ao preencher `DATABASE_URL`.

### Front-end

Em outro terminal PowerShell:

```powershell
cd "C:\Users\carli\Downloads\adrenaline_atualizado\adr\frontend"
& "..\backend\.venv\Scripts\python.exe" -m http.server 5173 --bind 127.0.0.1
```

Abra <http://127.0.0.1:5173>. O front detecta esse endereço e usa a API em `http://127.0.0.1:5000/api`.

### Alternativa local sem MySQL (SQLite)

Para navegar pelo sistema sem instalar MySQL, abra apenas o back-end SQLite:

```powershell
cd "C:\Users\carli\Downloads\adrenaline_atualizado\adr\backend"
& ".\.venv\Scripts\python.exe" run_sqlite.py
```

Depois, ligue o front com o comando acima. O banco local fica em `backend/instance/adrenaline-local.db`. SQLite é só para desenvolvimento; o controle de concorrência das reservas foi pensado para MySQL/InnoDB.

## Banco de dados e migrations

- A URL do banco é lida de `DATABASE_URL` (ou `MYSQL_URL`).
- `flask db upgrade` aplica cada migration pendente sem recriar as tabelas existentes.
- `flask seed` insere/atualiza categorias, esportes, locais, usuários e produtos de demonstração. Não use `--reset` em um banco com dados que queira preservar: esse parâmetro é para ambiente descartável.
- Nunca use `db.create_all()` para substituir migrations em produção.
- MySQL executa mudanças de esquema sem transação completa. Se uma migration interromper após criar tabela/coluna, leia o erro e corrija a migration antes de tentar novamente; não apague o banco nem marque a versão manualmente como aplicada.
- Para `sport_categories`, a migration de catálogo confere tabelas, índices e colunas já existentes antes de criá-los, permitindo retomar uma tentativa interrompida.

## Variáveis de ambiente

O modelo fica em `backend/.env.example`. Copie para `backend/.env` e preencha apenas localmente:

| Variável | Para que serve |
|---|---|
| `SECRET_KEY` | Segredo da sessão Flask; gere um valor longo e aleatório. |
| `JWT_SECRET_KEY` | Assina os tokens de login; use outro segredo aleatório. |
| `DATABASE_URL` | Endereço MySQL; localmente segue o formato `mysql+pymysql://usuario:senha@localhost:3306/adrenaline?charset=utf8mb4`. |
| `CORS_ORIGINS` | Origens permitidas, separadas por vírgula. No desenvolvimento: `http://localhost:5173,http://127.0.0.1:5173`. |
| `FRONTEND_URL` | Endereço do front-end; usado também no retorno do OAuth. |
| `JWT_ACCESS_HOURS` | Duração do token JWT em horas. |
| `TIMEZONE` | Fuso das reservas; normalmente `America/Sao_Paulo`. |
| `CANCELLATION_WINDOW_HOURS` | Antecedência mínima para cancelamento pelo usuário; padrão 24 h. |
| `COMPLETION_GRACE_HOURS` | Tempo após o início para concluir reservas automaticamente em listagens; padrão 2 h. |
| `MAIL_BACKEND` e `MAIL_*` | Envio de e-mail. `console` registra a mensagem no terminal; SMTP requer servidor e credenciais. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Credenciais do OAuth Google. |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Credenciais do OAuth GitHub. |
| `BEHIND_PROXY` | `true` quando a aplicação está atrás do proxy HTTPS do Railway. |

**Nunca envie `backend/.env` ao GitHub.** O `.gitignore` exclui esse arquivo; compartilhe segredos com a equipe por um canal privado e seguro, não em commits, issues ou README.

## Login Google e GitHub

Cadastre as URLs de callback nos respectivos painéis OAuth:

- Local: `http://127.0.0.1:5000/api/auth/oauth/google/callback`
- Local: `http://127.0.0.1:5000/api/auth/oauth/github/callback`
- Publicado: `https://SEU-DOMINIO/api/auth/oauth/google/callback`
- Publicado: `https://SEU-DOMINIO/api/auth/oauth/github/callback`

Coloque Client ID e Client Secret nas variáveis de ambiente do back-end (localmente no `.env`; no Railway, na aba de variáveis do serviço web). O endpoint `GET /api/auth/oauth/providers` mostra se cada provedor está configurado.

## Publicação no Railway

O `Dockerfile` fica na raiz deste repositório (`adr/`). Ele instala as dependências Python, copia `backend` e `frontend`, espera o banco, aplica `flask db upgrade`, executa `flask seed --no-admin` e inicia Gunicorn.

Para atualizar um serviço Railway já existente:

1. Faça commit e push da branch ligada ao serviço web (neste projeto, `main`). O Railway inicia um novo deploy quando recebe um commit.
2. No Railway, abra o projeto já existente e acompanhe **Deployments** do serviço web. Não crie outro serviço e não remova o serviço MySQL se já estiver em uso.
3. Verifique se o web service aponta para este repositório e se a raiz de build contém o `Dockerfile`.
4. O `DATABASE_URL` do serviço web deve referenciar o `MYSQL_URL` do serviço MySQL do mesmo projeto (por exemplo `${{MySQL.MYSQL_URL}}`; use o nome real do serviço).
5. Mantenha `SECRET_KEY`, `JWT_SECRET_KEY`, `BEHIND_PROXY=true`, `FRONTEND_URL` e `CORS_ORIGINS` nas variáveis do serviço web. `FRONTEND_URL` e `CORS_ORIGINS` devem usar o domínio HTTPS gerado.
6. Em **Settings → Networking → Public Networking**, gere ou confira o domínio público do web service. Compartilhe esse endereço.
7. Atualize callbacks OAuth com o domínio publicado, se usar esses logins.

O repositório pode ser privado; o Railway precisa ter acesso ao GitHub para clonar e publicar. O endereço do site, porém, é público para quem tiver o link. Os planos e limites da hospedagem podem mudar; verifique custos no painel Railway antes de manter os serviços ligados.

## Testes e verificações disponíveis

Os testes existentes usam banco temporário SQLite e não precisam tocar no MySQL da hospedagem. Para executá-los manualmente, dentro da pasta `backend`:

```powershell
& ".\.venv\Scripts\python.exe" -m pytest -v
```

Há também `backend/scripts/concurrency_check.py`, para verificar disputa pelas últimas vagas com a API e um banco MySQL executando. Este roteiro não foi executado como parte da edição deste README.

## Rotas da interface e API

### Interface (rotas por hash)

`/`, `/login`, `/cadastro`, `/esportes`, `/esportes/:id`, `/locais`, `/locais/:id`, `/eventos`, `/eventos/:id`, `/pesquisa`, `/explorar`, `/mapa`, `/quiz`, `/loja`, `/pagamento`, `/pagamento/revisao`, `/pagamento/provedor`, `/pagamento/aguarde`, `/perfil`, `/minhas-reservas`, `/notificacoes`, `/empresa`, `/empresa/local`, `/empresa/reservas`, `/empresa/assistente`, `/empresa/eventos`, `/empresa/avaliacoes`.

### API principal

Todas as rotas abaixo usam o prefixo `/api`.

| Área | Rotas mais usadas |
|---|---|
| Saúde | `GET /health` |
| Login | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `GET /auth/oauth/providers`, `GET /auth/oauth/<provider>`, `POST /auth/oauth/exchange` |
| Usuário | `GET/PATCH /users/me`, `GET /users/me/reviews` |
| Catálogo | `GET /categories`, `GET /categories/<id>`, `GET /sports`, `GET /sports/<id>` |
| Locais | `GET /locations`, `GET /locations/<id>`, `GET /locations/<id>/availability`, `GET /locations/<id>/reviews` |
| Eventos | `GET /events`, `GET /events/<id>` |
| Reservas | `POST/GET /reservations`, `GET /reservations/<id>`, `PATCH /reservations/<id>/cancel` |
| Avaliações | `POST /reviews` |
| Loja | `GET /marketplace/products`, `POST /marketplace/orders` |
| Pesquisa e quiz | `GET /search`, `GET /quiz/questions`, `POST /quiz/recommend` |
| Notificações | `GET /notifications`, `PATCH /notifications/<id>/read`, `PATCH /notifications/read-all` |
| Empresa | `/company/profile`, `/company/dashboard`, `/company/locations`, `/company/events`, `/company/reservations`, `/company/assistant/agenda`, `/company/reviews` |
| Administração | `/admin/stats`, `/admin/users`, `/admin/categories`, `/admin/sports` |

Rotas que alteram dados exigem autenticação e podem exigir um papel específico. Os serviços validam novamente os campos e permissões no back-end; a validação visual do front-end não substitui essa verificação.

## Dados de demonstração

O comando `flask seed` cria contas, empresas, locais, esportes, eventos e produtos para facilitar a apresentação. As credenciais abaixo são apenas locais/de demonstração e devem ser alteradas/removidas antes de qualquer uso real:

| Perfil | E-mail | Senha do seed |
|---|---|---|
| Usuário | `usuario@adrenaline.dev` | `Usuario@123` |
| Usuário 2 | `usuario2@adrenaline.dev` | `Usuario@123` |
| Empresa 1 | `empresa@adrenaline.dev` | `Empresa@123` |
| Empresa 2 | `empresa2@adrenaline.dev` | `Empresa@123` |
| Empresa 3 | `empresa3@adrenaline.dev` | `Empresa@123` |

Contas DEMO associadas às atrações seguem `demo-<slug-do-local>@adrenaline.test`, com a senha de seed acima. Esses endereços não confirmam parceria nem verificação dos locais. O seed não cria administrador por padrão no Railway. Para criar admin localmente, use `flask create-admin email@exemplo.com` e informe a senha no prompt.

## Limitações conhecidas

- Não há gateway de pagamento: Pix, boleto e cartões são encenados. A confirmação registra um pedido/reserva de demonstração; não existe cobrança, reembolso ou liquidação real. Para cartão, o front-end aceita números de demonstração definidos em `payment.js`; não informe dados bancários verdadeiros.
- A taxa de 1% em ingressos e a taxa de cadastro de local são registros de demonstração, sem transferência de dinheiro.
- A validação de empresa e CPF/documento não verifica identidade; documentos de demonstração não são enviados ao servidor.
- O assistente de agenda usa regras simples; não usa IA e não altera reservas automaticamente.
- As imagens enviadas pela equipe estão em `frontend/assets/imagens/`; locais e produtos que referenciam esses arquivos dependem deles estarem no repositório. Mapas e algumas imagens externas exigem internet.
- Upload de fotos/documentos, recuperação de senha, verificação de e-mail, gateway real, fila de e-mail, rotina agendada dedicada e funções sociais como posts/seguidores não fazem parte desta versão.
- O JWT fica em `sessionStorage`; isto é suficiente para o protótipo, mas uma aplicação comercial precisaria de uma revisão de segurança mais abrangente.

## Trabalho em equipe

Convide cada integrante como colaborador no repositório privado do GitHub. Cada pessoa pode clonar o projeto e trabalhar em uma branch própria. Revisem as alterações antes de integrar em `main`, porque essa branch pode acionar o deploy automático no Railway. Não compartilhem a senha da conta GitHub nem incluam `.env` e segredos em commits.
