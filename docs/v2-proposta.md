# v2 — Proposta de atualização

> Consolidado a partir de uma sessão de discussão em rounds (ver histórico de conversa). Todas as decisões abaixo foram revisadas e confirmadas explicitamente antes deste documento ser escrito.

## 1. Objetivo

Transformar o Phytora de uma ferramenta de diagnóstico pontual (foto → resultado, descartado) em uma **rede colaborativa de monitoramento fitossanitário regional**: usuários cadastram terrenos, cada diagnóstico vira um registro georreferenciado visível a outros usuários no mapa, e o sistema cruza esses registros com dados climáticos do INMET para alertar proativamente quem tem terrenos em zonas de risco.

Isso exige, pela primeira vez neste projeto: contas de usuário, um banco de dados persistente (hoje não existe nenhum), geolocalização, e um mapa no app.

## 2. Escopo

### Dentro do escopo

- Reestruturação do backend em camadas (`routes/controllers/services/repositories`) + migração completa para **TypeScript**
- **Postgres + PostGIS** via Docker Compose (ambiente local)
- **Knex** como query builder + sistema de migrations/seeds
- **Zod** para DTOs (validação em runtime + tipos TS inferidos), com `Entity`/`Input DTO`/`Output DTO` separados por recurso
- Autenticação: cadastro, login, **JWT** (access token 15min) + **refresh token rotativo** (30 dias, guardado hasheado em `Sessao`), `bcrypt` para senha
- CRUD de `Terreno`, catálogos `Cultura`/`Doenca`, `Cultura_Plantada`
- Adaptar o fluxo de inferência **já existente** para persistir o resultado como `Registro_Doenca` (hoje a imagem é processada e descartada)
- Armazenamento de fotos em **disco local** do servidor, servido via rota estática do Express, atrás de uma interface (`salvarFoto(buffer) → url`) trocável por S3/R2 depois
- Consulta espacial (`ST_DWithin`, `ST_Distance`) para registros/terrenos próximos
- Mapa no app mobile via `react-native-maps` — **Android apenas** nesta versão
- Migração do app de Expo Go puro para **dev client** (`expo-dev-client`), via `expo run:android` local ou EAS Build
- Integração com o INMET: seed de estações meteorológicas do RS com coordenadas, lookup da estação mais próxima **com dado disponível**, fallback para "clima indisponível" se nenhuma estação num raio de 50km tiver dado recente
- Regra de classificação de risco v1 (baseada em regras, não ML): mesma doença registrada em raio de **15km** nos últimos **7 dias**, cruzada com limiar climático simples — todos os limiares configuráveis via `.env`, não fixos no código
- Notificações geradas no backend e exibidas no app (push via `expo-notifications`, Android)

### Fora do escopo (explicitamente adiado)

- **iOS** — bloqueado sem Mac ou Apple Developer Program (US$ 99/ano); decisão fica para depois, condicionada a investir na conta paga
- Deploy em nuvem/produção — ambiente **local apenas** por enquanto (dev/demo acadêmico)
- "Logout de todos os dispositivos" simultaneamente — só logout do dispositivo atual nesta versão
- Armazenamento em S3/Cloudflare R2 — interface já pronta para trocar depois, sem esforço de migração
- Modelo de ML para classificação de risco — fica regra simples e configurável
- Workspace/monorepo compartilhando tipos entre `Phytora/` e `PhytoraAPI/` — DTOs são espelhados manualmente por enquanto (superfície de API pequena o suficiente para isso ser barato)

## 3. Mudanças por área

### App mobile (`Phytora/`)

- Migrar de Expo Go para dev client (`expo-dev-client` + `expo run:android` local, ou `eas build --profile development --platform android`)
- Novas telas: cadastro, login, lista/criação de terrenos (com captura de localização via GPS), mapa com marcadores de `Registro_Doenca`, lista de notificações
- `culture-selection.tsx` deixa de ser decorativo: passa a vincular a captura a um `Cultura_Plantada` real de um terreno do usuário
- Tokens armazenados via `expo-secure-store` (não `AsyncStorage`)
- `src/services/inference.ts` passa a: incluir header `Authorization` com o access token; enviar `id_terreno`/`id_cultura_plantada`/localização junto da foto para o novo endpoint `/registros`; tratar refresh automático de token em resposta 401
- Tipos DTO espelhados manualmente em `src/types/api.ts`, no mesmo formato dos DTOs do backend (mesma convenção de nomes, ver seção de naming abaixo)
- `react-native-maps` com clustering se o volume de marcadores justificar
- `expo-notifications` para push (Android)
- Tratamento de erro de rede visível ao usuário (hoje só há `console.error`)

### API (`PhytoraAPI/`)

- Migração completa para **TypeScript**, arquivo por arquivo, preservando o comportamento atual — validado por um teste manual ponta a ponta do `/infer` antes/depois de cada etapa da migração
- Reestruturação em camadas:
  ```
  src/
    server.ts        (bootstrap: valida modelo, sobe worker, sobe HTTP)
    app.ts           (montagem do Express)
    config/          (env e caminhos)
    db/
      knexfile.ts
      migrations/    (uma por entidade/alteração de schema)
      seeds/         (01_culturas.ts, 02_doencas.ts, 03_estacoes_inmet.ts)
    routes/
    controllers/
    services/        (regra de negócio, sem contato com DB nem I/O externo)
    repositories/    (query via Knex, único ponto de contato com o DB)
    infra/           (adaptadores externos: worker Python, cliente INMET, storage de fotos)
    middlewares/     (upload, autenticação, tratamento de erros)
    dtos/            (schemas Zod + tipos inferidos, Input/Output por recurso)
    types/           (tipos de domínio)
  ```

  > A camada `infra/` foi acrescentada durante a etapa 0: o worker Python (e, mais adiante,
  > o cliente do INMET e o storage de fotos) é I/O externo — não é regra de negócio
  > (`services/`) nem acesso a banco (`repositories/`), então precisava de um lugar próprio.
- Execução via `tsx` no dia a dia (`npm run dev`), com script de build (`tsc`) separado
- Middleware de autenticação (verifica JWT, injeta usuário autenticado no `request`)
- Serviço de storage de fotos abstraído; implementação inicial = disco local + rota estática `/uploads`
- Serviço de consulta espacial no `repository` (`ST_DWithin`, `ST_Distance`)
- Integração INMET: client HTTP para `apitempo.inmet.gov.br`, seed de estações do RS, lookup de estação mais próxima com fallback (raio máx. 50km, senão clima indisponível e risco cai só no critério de proximidade)
- Serviço de cálculo de risco (regra configurável via `.env`: `RISCO_RAIO_KM=15`, `RISCO_DIAS=7`, limiares climáticos)
- Geração de `Notificacao` quando um novo `Registro_Doenca` aciona zona de risco para terrenos de outros usuários
- `docker-compose.yml` com imagem `postgis/postgis` (Postgres + extensão PostGIS já incluída), volume persistente
- `.env`/`.env.example` com: connection string do DB, `JWT_SECRET`, `PORT`, `MODEL_PATH`, `PYTHON_CMD` (já existentes) + variáveis novas de risco/INMET

#### Convenção de nomes na fronteira da API

`snake_case` em português, ponta a ponta (banco → DTO → JSON → mobile) — ex: `{ "id_terreno": ..., "senha_hash": ... }` — fiel ao modelo de dados já especificado, sem camada de tradução para `camelCase`.

#### Endpoints

```
POST   /auth/registrar
POST   /auth/login
POST   /auth/refresh
POST   /auth/logout

GET    /terrenos                              (do usuário autenticado)
POST   /terrenos
GET    /terrenos/:id
PUT    /terrenos/:id
DELETE /terrenos/:id

GET    /culturas                               (catálogo fixo)
GET    /culturas/:id_cultura/doencas            (catálogo por cultura)

POST   /terrenos/:id_terreno/culturas-plantadas
GET    /terrenos/:id_terreno/culturas-plantadas
PUT    /culturas-plantadas/:id                  (ex: encerrar safra)

POST   /registros                              (foto + inferência + salva + dispara risco/notificação)
GET    /registros?lat=&lng=&raio_km=            (feed pro mapa)
GET    /registros/:id

GET    /notificacoes
PATCH  /notificacoes/:id                        (marcar como lida)
```

### Modelo de IA

Sem mudanças de arquitetura nesta atualização — mantém a CNN atual (4 doenças + folha saudável, treinada para soja). A única mudança é que o resultado da inferência passa a ser **persistido** (como `Registro_Doenca`) em vez de descartado após a resposta.

## 4. Critérios de aceite

- [ ] Usuário consegue se cadastrar e fazer login pelo app, recebendo tokens válidos
- [ ] Access token expira em 15min e é renovado automaticamente via refresh token rotativo, sem exigir novo login
- [ ] Usuário consegue cadastrar um terreno com localização (GPS do device) e associar uma cultura plantada a ele
- [ ] Ao tirar/escolher uma foto e rodar a inferência (fluxo já existente), o resultado é salvo como `Registro_Doenca` vinculado ao terreno/cultura/usuário, com a foto persistida em disco e acessível via URL
- [ ] O mapa no app exibe marcadores de `Registro_Doenca` (do próprio usuário e de outros), com foto e resultado ao tocar
- [ ] Um novo `Registro_Doenca` dispara consulta espacial que encontra terrenos de outros usuários dentro de 15km com a mesma doença nos últimos 7 dias, cruza com dado climático da estação INMET mais próxima (com fallback se não houver estação com dado disponível), e gera `Notificacao` para os donos desses terrenos quando a zona é classificada como risco
- [ ] Usuário recebe notificação push (Android) quando uma `Notificacao` é gerada para ele
- [ ] Toda a API roda em TypeScript, organizada em `routes/controllers/services/repositories/dtos`, sem regressão no endpoint `/infer` existente
- [ ] Ambiente local sobe via `docker-compose` (Postgres+PostGIS) + migrations/seeds do Knex aplicáveis do zero

## 5. Ordem de implementação

Cada etapa é testável isoladamente antes de seguir para a próxima:

0. ✅ **Concluída** — Reestruturar `PhytoraAPI` em camadas + migrar para TypeScript (preservando `/infer` intacto, validado por smoke test manual)
1. ✅ **Concluída** — Configurar Postgres+PostGIS via Docker Compose + Knex (migrations de todas as entidades, seeds de culturas/doenças/estações INMET)
2. ✅ **Concluída** (API e app, validada no emulador do Android Studio) — Sistema de contas e autenticação (cadastro, login, refresh rotativo, middleware de auth) + DTOs Zod
3. ⏸️ **Em stand-by** — Migrar o app mobile de Expo Go para dev client. Só a etapa 9 exige isso (push não funciona no Expo Go do Android); as etapas 4–8 seguem no Expo Go. Detalhes no `docs/v2-proposta.md` do app
4. 🚧 **Implementada, falta validar no emulador** (API validada pelo `smoke-terrenos.http`) — CRUD de Terrenos e Culturas Plantadas (API + telas no app)
5. 🚧 **Implementada, falta validar no emulador** (API validada, decisões em 5.1) — Adaptar o fluxo de inferência existente para persistir `Registro_Doenca` (upload de foto para disco local via storage abstraído)
6. ✅ **Implementada** (2026-10-27; API validada em 33 passos automáticos, inclusive privacidade, e visualizador web) — Endpoint de consulta espacial (registros próximos, terrenos em risco). Os terrenos em risco ficam para a etapa 8, que usa o ponto exato dentro da API
7. 🚧 **UI pronta, falta validar num aparelho** (o Google Maps fica em branco no emulador) — Integração com mapa no app (`react-native-maps`, exibir registros)
8. Integração com a API do INMET + lógica de cálculo de zona de risco (a API pública do INMET passou a exigir chave: ver pendências)
9. Sistema de notificações (geração no backend + `expo-notifications` no app). Proposta: dividir em 9a (lista no app, Expo Go) e 9b (push, depois da etapa 3)

Ordem recomendada a partir daqui: 6 → 7 → 8 → 9a → 3 → 9b. Pendências consolidadas em `docs/pendencias.md` do app (lado do app) e da API (lado da API).

## 5.1 Decisões tomadas durante a implementação

Registradas aqui porque complementam ou ajustam o plano original.

### Etapa 0 — TypeScript e camadas

- **Camada `infra/`** acrescentada (ver nota na seção 3): I/O externo não é `services/` nem `repositories/`.
- **Worker Python virou arquivo real** (`python/inference_worker.py`). Antes, o `server.js` guardava o código Python como string e reescrevia o arquivo a cada boot, duplicando a definição da CNN em dois lugares.

### Etapa 1 — Banco de dados

- **Chaves primárias em UUID** (`gen_random_uuid()`), não inteiros sequenciais. Os `id_registro` circulam publicamente no feed do mapa; id sequencial permitiria enumerar registros e usuários de terceiros.
- **`doenca.chave_modelo`** — coluna nova, não prevista no modelo original. Guarda a classe exata devolvida pela CNN (`ferrugem`, `mancha_alvo`, ...) separada do nome de exibição (`Ferrugem Asiática`). Sem ela, a etapa 5 teria que adivinhar a correspondência por manipulação de string.
- **`registro_doenca.id_doenca` é anulável** — o modelo tem uma classe `saudavel`, que não é doença. Folha saudável vira registro com `id_doenca` nulo (evidência de ausência), em vez de uma linha artificial "saudável" na tabela de doenças.
- **Só a soja tem doenças cadastradas** — é a única cultura com modelo treinado. Inventar listas de doenças para arroz/milho/trigo/fumo seria dado fictício.
- **Estações do INMET: Brasil inteiro (674), não só o RS.** Um terreno perto da divisa pode ter a estação mais próxima em SC ou em outro estado; o custo de 674 linhas é irrelevante e a restrição por UF seria artificial.
- **Porta 5433 no host** para o container, porque a máquina de desenvolvimento já tem um PostgreSQL 17 nativo ocupando a 5432 — com as duas na mesma porta, a conexão ia para o servidor errado e falhava a autenticação.
- **A migration do PostGIS não tem rollback.** A imagem `postgis/postgis` cria objetos próprios (schemas `tiger`, `topology`) que dependem da extensão, então o `DROP EXTENSION` falha e forçar com `CASCADE` destruiria o que a migration não criou. Para zerar de verdade: `npm run db:reset`.
- **`.env` carregado por caminho absoluto**, não pelo diretório atual: o CLI do Knex troca o working directory para `src/db/`, então o `dotenv/config` padrão não encontrava o arquivo e a API caía silenciosamente nos valores default.
- **Consultas espaciais sempre com cast `::geography`** — `ST_Distance` sobre `geometry(4326)` devolve graus, não metros, e o erro passa despercebido. Documentado no README da API.

### Etapa 2 — Autenticação

- **Refresh token é opaco, não JWT**: 32 bytes aleatórios, guardado no banco como **SHA-256** (não bcrypt). Token aleatório e longo não sofre força bruta, e o hash determinístico permite buscar a sessão por índice (`WHERE refresh_token_hash = ?`).
- **Detecção de reuso**: a `sessao` guarda também `refresh_token_hash_anterior`. Se um token já rotacionado for apresentado de novo, a sessão inteira é derrubada (indício de roubo). Coluna incluída editando a migration da etapa 1 diretamente, já que ela nunca foi commitada — exige `npm run db:reset`.
- **Expiração deslizante**: cada refresh estende `expira_em` por mais 30 dias. Quem usa o app ao menos uma vez por mês nunca precisa logar de novo.
- **Uma sessão por dispositivo**: login com um `device_id` que já tem sessão substitui a anterior. Sessões expiradas do usuário são apagadas no login.
- **`GET /auth/me`** acrescentado (não estava na lista de endpoints): o app confirma quem está logado e atualiza o nome em cache.
- **`/infer` continua público**: o modo convidado do app ("Análise Rápida" sem conta, que diagnostica mas não salva) continua existindo, e o endpoint será substituído por `/registros` na etapa 5.
- **Login sempre responde "email ou senha inválidos"**, sem revelar qual dos dois errou. Cadastro com email repetido responde 409.
- **Senha entre 8 e 72 bytes** — o bcrypt ignora silenciosamente o que passa de 72 bytes.
- **A API recusa subir sem `JWT_SECRET`** no `.env` (validação via Zod no boot), em vez de cair num default inseguro.
- **Adiados**: rate limit de tentativas de login (ambiente só local por enquanto) e testes automatizados — validação por roteiro manual em `scripts/smoke-auth.http`.

### Etapa 4 — Terrenos e culturas plantadas

Decidido em rodadas de perguntas (2026-10-21 a 2026-10-23). As decisões de tela estão no `docs/v2-proposta.md` do app.

**Terreno**
- **Continua sendo um ponto**, não um polígono.
- **Só o dono vê o terreno**: quem cria vira `proprietario` em `terreno_usuario`. Compartilhar fica para depois. Terreno de outro usuário (ou arquivado) responde **404**, não 403, para não revelar que ele existe.
- **A localização dos terrenos nunca é exposta a outros usuários.** O mapa mostra só registros.
- **Validação**: nome de 1 a 80 caracteres, sem repetir entre os terrenos ativos do mesmo usuário (**409**). Área opcional, maior que 0 e até 100.000 ha. Coordenadas dentro dos limites válidos, sem restringir ao Brasil. Como o nome fica em `terreno` e o dono em `terreno_usuario`, a unicidade é garantida no service, dentro de uma transação, e não por restrição do banco.
- **Localização no JSON**: `localizacao: { latitude, longitude }`, o mesmo formato do `expo-location` e do `react-native-maps`. Será reaproveitado em `registro_doenca` na etapa 5. A tradução para a ordem (longitude, latitude) do PostGIS fica só no repository. GeoJSON foi descartado: a ordem `[lng, lat]` é o contrário do app e o erro de inversão não dá sinal.
- **`PUT /terrenos/:id` recebe o objeto completo** e recalcula o município quando a localização muda. Os registros antigos não são afetados.
- **Excluir = arquivar** (`DELETE /terrenos/:id` preenche `terreno.arquivado_em`). Os registros continuam no mapa e no cálculo de risco; as culturas ativas são encerradas; o terreno arquivado sai do cálculo de quem deve ser notificado (etapas 8 e 9). Para isso, as chaves de `registro_doenca` para `terreno` e `cultura_plantada` passam de `ON DELETE CASCADE` para `RESTRICT`. Sem restauração por enquanto.

**Município**
- **Calculado pela API com a malha do IBGE no PostGIS**, nunca enviado pelo app nem editável. Não depende de serviço externo, impede dado errado e o código IBGE é a chave de dados de clima e agricultura.
- **Malha de qualidade `intermediaria`** (12,3 MB, ~100 pontos por município) da API de malhas do IBGE. A `minima` (3,6 MB) erra o município de terrenos a algumas centenas de metros da divisa. A malha só traz o código, então o nome e a UF vêm da API de localidades do IBGE.
- **Mesmo padrão do INMET**: `npm run ibge:municipios` baixa e junta os dados num `.json.gz` versionado em `seeds/data`, consumido pelo seed.
- **Ponto fora de qualquer município** (exterior, mar, fresta entre contornos): usa o município mais próximo até 5 km; além disso, `null`.
- **No JSON**: `municipio: { codigo_ibge, nome, uf } | null`.

**Cultura plantada**
- **Várias culturas ativas no mesmo terreno**, mas não a mesma cultura duas vezes (**409**). Talhões ficam como evolução.
- **`encerrada_em` substitui `ativa`**: a cultura está ativa quando `encerrada_em` é nulo, e os dois campos nunca se contradizem. Um índice único parcial em (`id_terreno`, `id_cultura`) onde `encerrada_em IS NULL` garante a regra acima no próprio banco.
- **Não pode ser excluída nem reaberta**, só editada e encerrada. `POST /culturas-plantadas/:id/encerrar` recebe `{ encerrada_em }` opcional (padrão hoje), entre a data de plantio e hoje. Encerrar uma cultura já encerrada responde **409**. Substitui o "encerrar via `PUT`" do plano original.
- **Data de plantio** obrigatória, sem datas futuras. **Safra** no formato `2025/2026`, preenchida pela data de plantio (julho a dezembro → `AAAA/AAAA+1`; janeiro a junho → `AAAA-1/AAAA`) e editável. Sem diferenciar safrinha.
- **Todas as culturas do catálogo podem ser plantadas**, embora só a soja tenha diagnóstico.

**Endpoints da etapa 4** (ajustam a lista da seção 3):
```
GET    /culturas                               (catálogo)
GET    /terrenos                               (ativos, com município e culturas ativas)
POST   /terrenos
GET    /terrenos/:id                           (com culturas ativas e encerradas)
PUT    /terrenos/:id                           (objeto completo; recalcula o município)
DELETE /terrenos/:id                           (arquiva e encerra as culturas)
POST   /terrenos/:id_terreno/culturas-plantadas
PUT    /culturas-plantadas/:id                 (data de plantio e safra)
POST   /culturas-plantadas/:id/encerrar
```
`GET /terrenos/:id_terreno/culturas-plantadas` saiu (o detalhe do terreno já traz as culturas). `GET /culturas/:id/doencas` fica para a etapa 5.

**Migrations**: novas, sem editar as da etapa 1, que já está commitada.
1. Tabela `municipio` (`codigo_ibge`, `nome`, `uf`, geometria com índice GIST) + seed.
2. `terreno`: `arquivado_em` e `codigo_ibge` (chave estrangeira opcional para `municipio`).
3. `registro_doenca`: `CASCADE` → `RESTRICT` para `terreno` e `cultura_plantada`.
4. `cultura_plantada`: cria `encerrada_em`, remove `ativa`, cria o índice único parcial.

**Validação**: roteiro manual em `scripts/smoke-terrenos.http`, como na etapa 2.

**Decididos durante a implementação**
- **`GET /culturas` é público**: é um catálogo fixo, sem dado de usuário, e o modo convidado pode precisar dele.
- **"Hoje" é o dia no fuso de Brasília** (`America/Sao_Paulo`), não o do servidor. Perto da meia-noite os dois podem estar em dias diferentes, e "plantio no futuro" passaria ou falharia errado.
- **Colunas `date` chegam do driver como texto `AAAA-MM-DD`** (`types.setTypeParser(1082)` no `knex.ts`). Por padrão viram `Date` à meia-noite local e mudam de dia ao virar JSON em UTC.
- **`ErroDeCampo`** (400 com `detalhes: [{ campo, mensagem }]`) para regras que o Zod não checa sozinho, como "não pode ser no futuro". O app mostra a mensagem no campo, igual a um erro de validação.
- **Nome repetido compara sem diferenciar maiúsculas** ("Lavoura" = "LAVOURA"). Contra cadastros simultâneos, a transação pega um `pg_advisory_xact_lock` por usuário. Testado com 3 POSTs paralelos: um 201, dois 409.
- **`data_plantio` e `safra` viraram `NOT NULL`** na mesma migration do `encerrada_em`.
- **Cultura encerrada ainda pode ser editada** (data e safra), desde que o plantio não fique depois do encerramento.
- **Id da rota que não é UUID responde 404**, em vez do 500 que o Postgres daria.
- **A malha do IBGE tem 5.570 municípios; a API de localidades, 5.571.** Boa Esperança do Norte/MT é mais nova que a malha e fica sem contorno até a próxima versão.
- **Validação**: os 29 passos do `smoke-terrenos.http`, mais concorrência de nome e de cultura, e o `/infer` igual ao baseline (septoria, 0,6352).

### Etapa 5 — Diagnóstico vira registro

Decidido em duas rodadas de perguntas (2026-10-24). As decisões de tela estão no `docs/v2-proposta.md` do app.

**Modo anônimo (decisão dele, substitui o "ponto aproximado" proposto no roadmap)**
- Coluna `usuario.modo_anonimo` (boolean). **Ligado:** os registros da pessoa aparecem para os outros só pelo município. **Desligado:** aparece o ponto exato onde a doença foi identificada.
- **Vale pela conta, lido na hora de exibir**: mudar a configuração vale para todos os registros, antigos e novos. Os dados exatos são sempre armazenados; só não são expostos enquanto a conta estiver anônima.
- **O ponto exato é usado no cálculo de risco** mesmo em contas anônimas, sem nunca ser exibido. O aviso do cadastro diz isso.
- **Escolha obrigatória no cadastro**, sem valor padrão: `/auth/registrar` exige `modo_anonimo` (400 sem ele). Editável por `PATCH /auth/me { modo_anonimo }`.
- **Contas criadas antes da coluna ficaram anônimas** (`true`), a opção que protege.
- O registro guarda o código IBGE do município do ponto, para a exibição anônima (marcador no centro do município, a partir da etapa 6/7).

**Registro**
- **Só soja** gera registro (única cultura com modelo; uma folha de milho viraria uma doença de soja falsa). Outra cultura → 400 no campo `id_cultura_plantada`.
- **Só cultura ativa de terreno ativo do usuário**: terreno alheio ou arquivado → 404; cultura encerrada → 409.
- **Localização**: câmera com GPS → o ponto do GPS; câmera sem GPS → o ponto do terreno; **galeria → sempre o ponto do terreno**, mesmo que o app mande coordenadas (a foto pode ter sido tirada em outro lugar). `origem_localizacao` e `origem_foto` ficam guardadas.
- **Data**: o relógio do servidor ao receber (`data_registro` default `now()`).
- **Galeria entra no cálculo de risco normalmente** por enquanto; a origem guardada permite mudar a regra se gerar alertas falsos.
- **Inconclusivo**: confiança abaixo de `REGISTRO_CONFIANCA_MINIMA` (0,6, no `.env`). O registro é salvo e o dono vê, mas fica fora do mapa público e do risco.
- **Guardado também**: classe exata da CNN (inclusive `saudavel`), top-3, versão do modelo (SHA-256 do `.pth`, 12 caracteres, calculado uma vez) e precisão do GPS.
- **Folha saudável** vira registro com `id_doenca` nulo, como previsto na etapa 1.
- **Não pode ser apagado** nesta versão (alimenta o mapa e o risco de outras pessoas). "Ocultar" fica para depois da v2.
- **Sem internet não há registro**: o app mantém a foto na tela para tentar de novo; fila offline fica no backlog.

**Fotos**
- `infra/fotos.ts`: interface `salvar(temporário) → { chave, url }` / `apagar(chave)`, implementada em disco (`FOTOS_DIR`, padrão `.runtime/fotos/AAAA/MM/<uuid>.jpg`). Trocar por S3/R2 é outra implementação da mesma interface.
- **Públicas e sem login** em `/fotos/...` (`express.static`, cache longo), porque vão para o mapa. O nome aleatório impede listar as fotos.
- **Ordem**: CNN no arquivo temporário → move a foto → grava o registro. Se a gravação falhar, a foto é apagada; o temporário do upload é sempre removido, inclusive quando o corpo é inválido (por isso o corpo multipart é validado no service, e não no middleware `validar`).
- **EXIF**: o app regrava a foto (`expo-image-manipulator`) antes de enviar. No Android a regravação usa `Bitmap.compress`, que não copia metadados, então a API não precisa de biblioteca de imagem (sharp descartado). Conferir numa foto real enviada pelo app.

**Endpoints da etapa 5**
```
POST  /registros                 multipart: image, id_cultura_plantada, origem_foto, latitude?, longitude?, precisao?
GET   /registros/:id             só quem registrou (a visão pública entra na etapa 6)
GET   /terrenos/:id/registros    diagnósticos do terreno, os mais recentes primeiro (até 50)
PATCH /auth/me                   { modo_anonimo }
GET   /fotos/AAAA/MM/<uuid>.jpg  a foto
```
`GET /culturas/:id/doencas` não foi criado (nenhuma tela usa).

**Validação**: 28 passos (cadastro com e sem escolha, PATCH, câmera com e sem GPS, galeria, milho, corpo inválido, sem foto, sem login, cultura alheia e encerrada, foto pela URL, listagem) e `/infer` igual ao baseline. Nenhum temporário sobra depois dos erros. Roteiro manual em `scripts/smoke-registros.http`.

### Etapa 6 — Consulta espacial (feed do mapa)

Decidido na rodada F0 de 2026-10-27 (todas as recomendações aceitas; perguntas e motivos em `PD/Phytora/docs/plano-acao-etapa6.md`, seção 3).

**Privacidade: o filtro usa a posição EXIBIDA**
- Cada registro tem uma posição exibida: o ponto exato (conta não anônima) ou o **centro do município** (conta em modo anônimo). **Todo filtro de área e toda contagem usam a posição exibida**, nunca o ponto exato. Filtrar pelo ponto exato e só depois trocar pelo centro deixaria triangular a lavoura de uma conta anônima: bastaria estreitar a área até o registro aparecer e sumir.
- Anônimo sem município (ponto a mais de 5 km de qualquer município) **nunca aparece**.
- Nenhum campo identifica o autor ou o terreno: sem `id_user`, `id_terreno`, `id_cultura_plantada`, `precisao_gps_m`, origem, top-3 ou versão do modelo.
- O próprio usuário se vê como os outros o veem (anônimo → município). O ponto exato dele continua em `GET /terrenos/:id/registros`.
- Não há rota pública por raio (`?lat=&lng=&raio_km=` do plano original): seria o mesmo vazamento por outro caminho. A distância até os terrenos é calculada no app sobre as posições exibidas ("cerca de" para anônimos); a distância real entra só na etapa 8, dentro da API.

**O que entra**: registros não inconclusivos dos últimos `dias` (7, 14 ou 30; padrão 30), inclusive de terreno arquivado e cultura encerrada. Saudáveis só com `saudaveis=true`.

**Centro do município**: coluna `municipio.centro` = `ST_PointOnSurface(geometria)` (migration `20261027120001`), não `ST_Centroid`, que pode cair fora de um município em forma de "C". Conferido: os 5.570 centros ficam dentro do próprio contorno. O seed 04 também preenche a coluna (`db:reset` + `seed` validado do zero). Índice GIST no centro.

**Índice**: `registro_doenca (data_registro DESC) WHERE NOT inconclusivo` (migration `20261027120002`).

**Limites**: no máximo 300 pontos por consulta (os mais recentes); a resposta traz `truncado` e o app passa ao panorama. Área máxima de 2° nos pontos e 12° no resumo (400 "Área grande demais" acima disso; o app corta a área em volta do centro).

**Implementação**: uma CTE (`REGISTROS_PUBLICOS` em `registro.repository.ts`) resolve a posição exibida uma vez; pontos e resumo partem dela. A query string é validada no controller (o middleware `validar` só lê o corpo). `saudaveis` é um enum `"true"/"false"`, porque `z.coerce.boolean()` trataria `"false"` como verdadeiro. **Desempenho**: 0,45 ms no `EXPLAIN ANALYZE` com 145 registros; a alternativa `UNION ALL` (dois ramos indexados) fica para quando o volume pedir.

**Endpoints da etapa 6**
```
GET /registros?norte=&sul=&leste=&oeste=&dias=&doenca=&saudaveis=
    → { registros: RegistroPublicoOutput[], truncado }   (login obrigatório)
GET /registros/resumo?(mesmos parâmetros)
    → [{ municipio, centro, total }]                       (login obrigatório)
```
`GET /registros/:id` continua só do autor.

**Dados de demonstração**: `npm run demo:registros` cria demo1/demo2 (anônimas) e demo3 (ponto exato) `@phytora.test`, 6 terrenos com soja na região de Santa Maria e 140 registros em 30 dias (cerca de 10% inconclusivos). Senha em `DEMO_SENHA` no `.env`. `npm run demo:limpar` apaga tudo delas. É script e não seed para não ir parar em qualquer banco.

**Validação**: 33 passos automáticos (filtros, ordem, resumo = pontos, foto pública, truncado com 381 registros, entrada inválida e privacidade: centro do município, triangulação com caixa de ~100 m no ponto exato, troca do modo anônimo, anônimo sem município, inconclusivos) e `/infer` igual ao baseline. Roteiro manual em `scripts/smoke-mapa.http`. Visualizador web em `scripts/visualizar-busca.html` (Leaflet + OpenStreetMap, sem depender do Google Maps), com modo de teste de triangulação.

### Tela Início — registros do próprio usuário (2026-10-28)

A tela Início do app (estatísticas dos campos e histórico) precisava dos registros do usuário numa chamada só. Antes só existia `GET /terrenos/:id/registros`, uma chamada por terreno e sem os terrenos arquivados.

```
GET /registros/meus?dias=   → RegistroOutput[]   (login obrigatório)
```
- `dias` inteiro de 1 a 365, padrão 30. O app pede 365: o histórico mostra os últimos mesmo depois de meses sem analisar.
- Só os registros de quem pede, os mais recentes primeiro, **inclusive inconclusivos e de terrenos arquivados** (é a visão do dono, com o ponto exato, como `GET /registros/:id`). Teto de 500.
- As contas (percentual de saudáveis, semanas) ficam no app, que já tem a lista; a API não ganhou rota de agregação.
- Validação: lista só os do usuário (demo1 × demo3 sem interseção), ordem decrescente, filtro de período, 400 para `dias` 0, 400, 2,5 e texto, 401 sem login.

### Etapa 8 — INMET (decidido antecipadamente, durante a etapa 3)

- **A estação de um terreno não é guardada**: nada de `terreno.id_estacao` nem tabela de ligação. A mais próxima é calculada na hora com o operador `<->` (vizinho mais próximo pelo índice GIST, menos de 1 ms entre 674 estações). Guardar a estação criaria um cache que fica errado sem aviso, porque a estação certa depende de qual está **com dado disponível**, e estações entram e saem de pane (159 das 674 hoje).
- **O que é guardado são as leituras de clima** por estação (ex: tabela `leitura_clima`), reaproveitadas por algumas horas. A chamada HTTP ao `apitempo.inmet.gov.br` é a parte cara e instável do cálculo de risco, e vários terrenos de uma região usam a mesma estação.
- O cálculo de risco roda uma vez por **novo registro**, não ao abrir o mapa; o mapa não precisa da estação.

### Comentários nas ocorrências (2026-12-05)

Quem mora perto de uma ocorrência do mapa pode confirmar o diagnóstico, corrigir a inferência ou alertar os vizinhos. Plano e rodada de perguntas no documento "Phytora — Plano de implementação dos comentários" (Claude Docs); ele aceitou todas as recomendações (Q1–Q9).

```
GET    /registros/:id/comentarios  → { comentarios: ComentarioOutput[] }   (login obrigatório)
POST   /registros/:id/comentarios  { texto } → 201 ComentarioOutput
DELETE /comentarios/:id            → 204
GET    /registros                  → cada registro ganha total_comentarios
```

- **Tabela `comentario`**: `id_comentario`, `id_registro` (FK, `CASCADE`), `id_user` (FK, `RESTRICT`, como em `registro_doenca`), `texto` (`CHECK` de 1 a 500 caracteres) e `criado_em`. Índice `(id_registro, criado_em)` para a conversa e a contagem.
- **Só em ocorrências do mapa**: o registro precisa existir, não ser inconclusivo e ter posição exibida (anônimo sem município fica fora), o mesmo critério do feed. **Saudáveis também recebem comentários** (Q5): o filtro "saudáveis" as põe no mapa, e o vizinho pode apontar a doença que o modelo não viu. **Sem limite de idade** (Q2): o app só chega à ocorrência pelo mapa, que mostra até 30 dias.
- **Ninguém é identificado**: `ComentarioOutput` traz `papel` (`autor_registro` quando quem comentou é quem registrou, senão `produtor`) e `meu`, nunca nome nem `id_user`. O papel é calculado na leitura, não gravado.
- **Exclusão definitiva** (Q4), só pelo autor do comentário. Comentário alheio ou inexistente dá **404**, não 403, como `GET /registros/:id`. Sem edição.
- **Ordem cronológica**, do mais antigo ao mais novo. Texto guardado depois do `trim`; o app desenha com `<Text>`, que não interpreta HTML.
- **Comentar não altera o diagnóstico salvo.**
- **Fora desta versão** (limitações): moderação e denúncia, limite de envios por minuto, tempo real e notificação ao autor do registro (Q8, Q9).
- `npm run demo:limpar` apaga também os comentários das contas demo (`comentario.id_user` é RESTRICT).

**Validação**: migration sobe, desce e sobe limpa; 25 passos automáticos (os do `scripts/smoke-comentarios.http` e extras: 500 caracteres aceitos, número no lugar do texto, `DELETE` com id inválido, saudável aceita comentário, nenhum campo identificador na resposta); feed do mapa sem regressão (127 pontos = soma do resumo, filtros, privacidade, área inválida); `/infer` igual ao baseline.

## 6. Perguntas em aberto

Nenhuma no momento. Pontos explicitamente adiados para depois (não bloqueiam esta versão): suporte a iOS, deploy em nuvem, logout de todos os dispositivos, storage em S3/R2, modelo de ML para risco.
