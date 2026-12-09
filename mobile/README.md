# Adrenaline Mobile

App em Expo SDK 57, React Native, TypeScript e Expo Router. Ele usa a API Flask do projeto; nunca se conecta diretamente ao MySQL.

## Recursos do app

- Início, esportes, categorias e locais com busca.
- Detalhes dos locais, fotos, orientações, avaliações exibidas e horários disponíveis.
- Mapa interativo OpenStreetMap nos detalhes do local, com marcador, endereço, links para Google Maps/Waze e cópia do endereço.
- Localização pelo endereço com busca aproximada por cidade/UF se as coordenadas não estiverem cadastradas.
- Escolha de data, horário e quantidade de pessoas; vagas esgotadas ficam desabilitadas.
- Login e cadastro com e-mail e senha, Google e GitHub quando configurados na API.
- Loja com catálogo, estoque, sacola e checkout.
- Agenda de eventos, compra de ingressos e consulta de vagas.
- Quiz com recomendações de esportes.
- Pagamentos demonstrativos por Pix, boleto, Visa e Mastercard. Não solicita dados de cartão nem faz cobrança.
- Perfil com reservas e opção de cancelar dentro do prazo permitido.

O app oferece à conta de empresa uma área para escolher os locais cadastrados, selecionar uma miniatura de capa separada e gerenciar a galeria. O painel completo de reservas e eventos da empresa continua disponível no site web. A API social precisa incluir o callback mobile que está no código do back-end.

## Executar localmente no VS Code

Use dois terminais.

### Back-end

    cd "C:\Users\carli\Downloads\site tcc\adrenaline_atualizado\adr\backend"
    & ".\.venv\Scripts\python.exe" -m flask --app run.py run --host 0.0.0.0 --port 5000

### Expo Go

    cd "C:\Users\carli\Downloads\site tcc\adrenaline-main mobile\mobile"
    npx expo start

Abra o Expo Go no celular e leia o QR Code. Computador e celular devem estar na mesma rede Wi-Fi.

Se o celular não alcançar a API, rode ipconfig, copie o IPv4 do computador e crie mobile/.env com:

    EXPO_PUBLIC_API_URL=http://IPV4_DO_COMPUTADOR:5000/api

Depois reinicie o Expo:

    npx expo start --clear

## Gerar APK para compartilhar

O perfil preview de eas.json gera APK Android para instalação direta e distribuição interna. Para que o APK funcione fora da sua rede, configure a URL pública HTTPS da API (por exemplo, o domínio público do serviço do back-end com /api no final). Não use localhost nem o IP local do computador no APK.

No terminal do VS Code, dentro da pasta mobile:

    npx eas-cli@latest login
    npx eas-cli@latest init
    npx eas-cli@latest env:set --name EXPO_PUBLIC_API_URL --value https://SEU-DOMINIO-PUBLICO/api --environment preview --visibility plaintext
    npx eas-cli@latest build --platform android --profile preview

O EAS pedirá para criar ou selecionar um projeto Expo e preparar a chave de assinatura Android. Quando o build terminar, baixe o arquivo APK na página do build ou pelo link exibido no terminal. Esse link pode ser compartilhado com a equipe. Cada pessoa instala o APK em um celular Android e autoriza a instalação do arquivo quando o Android solicitar.

Depois de alterar o callback OAuth no back-end, publique essa atualização no serviço do back-end antes de testar Google/GitHub no APK.

## Arquivos principais

- src/app/(tabs)/index.tsx: início e atalhos.
- src/app/(tabs)/explore.tsx: catálogo de esportes.
- src/app/(tabs)/locations.tsx: locais pesquisáveis.
- src/app/locations/[id].tsx: detalhes, disponibilidade e reserva.
- src/app/company/locations/index.tsx e src/app/company/locations/[id].tsx: seleção dos locais da empresa e gerenciamento de miniatura/galeria.
- src/lib/api.ts: chamadas à API, incluindo envio multipart de arquivos selecionados no celular.
- src/components/location-map.tsx: mapa interativo Leaflet dentro de uma WebView.
- src/lib/geocoding.ts: busca de coordenadas pelo Nominatim/OpenStreetMap.
- src/app/events.tsx e src/app/events/[id].tsx: agenda e ingressos.
- src/app/shop.tsx: loja e sacola.
- src/app/quiz.tsx: quiz de recomendação.
- src/app/(tabs)/profile.tsx: conta, login e reservas.
- src/app/checkout.tsx: checkout de reservas, ingressos e loja.
- src/lib/api.ts: chamadas à API.
- src/lib/auth-context.tsx: sessão segura no celular.
- eas.json: perfis de APK e distribuição.

O APK inclui o endereço público da API no app. A URL é pública; nunca coloque senhas, tokens OAuth ou outras chaves privadas em variáveis EXPO_PUBLIC.
