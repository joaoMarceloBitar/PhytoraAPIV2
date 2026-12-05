# Phytora API

API de inferência de fitopatologias: recebe uma imagem de folha, executa a inferência em um modelo CNN treinado no PyTorch e retorna a classe prevista.

A API é escrita em **TypeScript/Node.js**, mas a inferência roda em **Python/PyTorch**, já que o modelo treinado está no formato `.pth`. O processo Python fica vivo entre requisições (carregar o modelo é caro) e se comunica com o Node por stdin/stdout, um JSON por linha.

---

## Estrutura

```txt
PhytoraAPI/
├── src/
│   ├── server.ts                       # bootstrap: valida modelo, sobe worker, sobe HTTP
│   ├── app.ts                          # montagem do Express (middlewares + rotas)
│   ├── config/env.ts                   # variáveis de ambiente e caminhos
│   ├── db/
│   │   ├── knexfile.ts                 # configuração do Knex (conexão, migrations, seeds)
│   │   ├── knex.ts                     # instância de conexão usada pelos repositories
│   │   ├── migrations/                 # uma migration por entidade do modelo
│   │   └── seeds/                      # catálogos: culturas, doenças, estações do INMET, municípios do IBGE
│   ├── routes/                         # definição das rotas
│   ├── controllers/                    # entrada/saída HTTP, chama services
│   ├── services/                       # regra de negócio (sem acesso a DB ou I/O externo)
│   ├── repositories/                   # acesso ao banco de dados (único ponto que usa o Knex)
│   ├── infra/                          # adaptadores externos (worker Python, INMET, storage)
│   ├── middlewares/                    # upload, autenticação, validação, erros
│   ├── dtos/                           # schemas Zod de entrada + tipos de saída
│   ├── erros.ts                        # ErroHttp: erro com status, lançável de qualquer camada
│   └── types/                          # tipos do domínio
├── python/
│   └── inference_worker.py             # worker de inferência (PyTorch)
├── scripts/
│   ├── atualizar-estacoes-inmet.ts     # baixa o catálogo de estações do INMET
│   ├── atualizar-municipios-ibge.ts    # baixa a malha de municípios do IBGE
│   ├── smoke-auth.http                 # roteiro de teste manual da autenticação
│   ├── smoke-comentarios.http          # roteiro de teste manual dos comentários nas ocorrências
│   ├── smoke-registros.http            # roteiro de teste manual dos registros de doença
│   └── smoke-terrenos.http             # roteiro de teste manual de terrenos e culturas
├── models_saved/
│   └── model.pth                       # checkpoint treinado
├── docker-compose.yml                  # Postgres + PostGIS para desenvolvimento
└── .runtime/uploads/                   # imagens temporárias (apagadas após a inferência)
```

---

## 1. Instalar dependências do Node

```bash
npm install
```

## 2. Criar o ambiente Python

### Windows PowerShell

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
```

### Linux/macOS

```bash
python3 -m venv .venv
source .venv/bin/activate
```

## 3. Instalar dependências Python

```bash
pip install -r requirements.txt
```

## 4. Configurar variáveis de ambiente

```bash
cp .env.example .env
```

Se o venv não estiver ativado no shell que roda a API, aponte o `PYTHON_CMD` para o interpretador do venv (ex.: `./.venv/Scripts/python.exe` no Windows).

Preencha o `JWT_SECRET` (mínimo 32 caracteres) — **sem ele a API não sobe**. Para gerar um:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

## 5. Colocar o modelo treinado

O checkpoint precisa estar em `models_saved/model.pth` — se o arquivo não existir, a API não inicia. O mesmo vale para o banco: a API confere a conexão no boot e, se o container não estiver de pé, encerra pedindo `npm run db:up`.

## 6. Subir o banco (Postgres + PostGIS)

```bash
npm run db:up        # sobe o container
npm run migrate      # cria o schema
npm run seed         # carrega culturas, doenças, estações do INMET e municípios do IBGE
```

O container publica a porta **5433** no host (e não 5432) para não colidir com um PostgreSQL instalado nativamente na máquina — é a porta que o `.env` já aponta.

Outros comandos:

```bash
npm run db:down             # para o container (mantém os dados)
npm run db:reset            # apaga o volume e recria o banco do zero
npm run migrate:rollback    # desfaz o último lote de migrations
npm run migrate:status      # lista migrations aplicadas/pendentes
npm run inmet:estacoes      # atualiza o catálogo de estações do INMET
npm run ibge:municipios     # atualiza a malha de municípios do IBGE
npm run demo:registros      # contas demo@phytora.test e registros para o mapa (precisa de DEMO_SENHA no .env)
npm run demo:limpar         # apaga as contas de demonstração e tudo delas
```

## 7. Rodar

```bash
npm run dev     # desenvolvimento (tsx, recarrega ao salvar)
npm start       # compila (tsc) e roda a partir de dist/
npm run typecheck
```

Saída esperada:

```txt
Inicializando API de inferência CNN...
Modelo esperado em: .../models_saved/model.pth

API iniciada com modelo carregado.
Dispositivo usado pelo PyTorch: cpu
Classes carregadas: ["ferrugem","mancha_alvo","mosaico","saudavel","septoria"]

Servidor rodando em: http://localhost:3080
Endpoint de inferência: POST http://localhost:3080/infer
Autenticação: http://localhost:3080/auth/*
Terrenos e culturas: http://localhost:3080/terrenos, /culturas
Registros de doença: POST http://localhost:3080/registros · fotos em /fotos
```

---

## Autenticação

```txt
POST /auth/registrar   {nome, email, senha, device_id} → 201 {access_token, refresh_token, usuario}
POST /auth/login       {email, senha, device_id}       → 200 {access_token, refresh_token, usuario}
POST /auth/refresh     {refresh_token}                 → 200 {access_token, refresh_token}
POST /auth/logout      {refresh_token}                 → 204
GET  /auth/me          Authorization: Bearer <access>  → 200 {id_user, nome, email}
```

- **Access token**: JWT (HS256) válido por `ACCESS_TOKEN_MINUTOS` (15). Vai no header `Authorization: Bearer ...` das rotas protegidas.
- **Refresh token**: valor aleatório opaco, válido por `REFRESH_TOKEN_DIAS` (30) a partir do **último** uso. Cada `/auth/refresh` devolve um par novo e invalida o token usado. Reapresentar um token já trocado derruba a sessão (indício de roubo) — por isso o cliente não pode disparar dois refreshes em paralelo com o mesmo token.
- **Sessões**: uma por `(usuário, device_id)`; login no mesmo aparelho substitui a anterior. No banco fica só o SHA-256 do refresh token.
- **Erros**: sempre `{ ok: false, error }`; um 400 de validação traz também `detalhes: [{ campo, mensagem }]`. Login errado responde `Email ou senha inválidos.` sem dizer qual dos dois.

Roteiro de teste manual: `scripts/smoke-auth.http` (extensão REST Client do VS Code).

## Terrenos e culturas plantadas

```txt
GET    /culturas                                  → 200 [{id_cultura, nome}]   (público)
GET    /terrenos                                  → 200 [terreno + culturas_ativas]
POST   /terrenos            {nome, area_hectares?, localizacao}               → 201 terreno
GET    /terrenos/:id                              → 200 terreno + culturas_ativas + culturas_encerradas
PUT    /terrenos/:id        {nome, area_hectares?, localizacao}               → 200 terreno
DELETE /terrenos/:id                              → 204 (arquiva)
POST   /terrenos/:id_terreno/culturas-plantadas {id_cultura, data_plantio, safra?} → 201
PUT    /culturas-plantadas/:id {data_plantio, safra?}                         → 200
POST   /culturas-plantadas/:id/encerrar {encerrada_em?}                       → 200
```

- Todas, menos `/culturas`, exigem `Authorization: Bearer <access>`. Terreno de outro usuário, arquivado ou com id inválido responde **404**.
- `localizacao` é `{ latitude, longitude }`. O **município** (`{ codigo_ibge, nome, uf }` ou `null`) é calculado pela API, nunca enviado.
- `DELETE` **arquiva**: o terreno some das listas, as culturas ativas são encerradas hoje e os registros de doença continuam no mapa.
- Datas em `AAAA-MM-DD`; "hoje" é o dia no fuso de Brasília. `safra` (`2025/2026`) é calculada pela data de plantio quando omitida.
- **409** para nome de terreno repetido (entre os ativos do usuário), a mesma cultura ativa duas vezes no terreno, e encerrar uma cultura já encerrada.

Roteiro de teste manual: `scripts/smoke-terrenos.http`.

## Registros de doença

```txt
POST  /registros   multipart: image, id_cultura_plantada, origem_foto (camera|galeria),
                   latitude?, longitude?, precisao?           → 201 registro
GET   /registros/:id                                          → 200 registro (só quem registrou)
GET   /terrenos/:id/registros                                 → 200 [registro], mais recentes primeiro
PATCH /auth/me     { modo_anonimo }                           → 200 perfil
GET   /fotos/AAAA/MM/<uuid>.jpg                               → a foto (pública, sem login)
```

- O diagnóstico salvo roda a mesma CNN do `/infer`, guarda a foto em `FOTOS_DIR` (padrão `.runtime/fotos`) e grava o registro. Se a gravação falhar, a foto é apagada; o temporário do upload é sempre removido.
- Só soja (única cultura com modelo) e só cultura ativa de terreno ativo.
- **Localização**: câmera com GPS → o ponto do GPS; câmera sem GPS ou galeria → o ponto do terreno. O município é calculado a partir do ponto.
- Confiança abaixo de `REGISTRO_CONFIANCA_MINIMA` (0,6) → `inconclusivo`.
- `/auth/registrar` exige `modo_anonimo` (sem padrão: é a escolha explícita do usuário). Ver `docs/banco-de-dados.md`.

Roteiro de teste manual: `scripts/smoke-registros.http`.

## Mapa: busca por área (etapa 6)

```txt
GET /registros?norte=&sul=&leste=&oeste=&dias=&doenca=&saudaveis=
                    → 200 { registros: [registro público], truncado }
GET /registros/resumo?(mesmos parâmetros)
                    → 200 [{ municipio, centro, total }]
```

- Login obrigatório. `dias` = 7, 14 ou 30 (padrão 30); `doenca` = chave do modelo (`ferrugem`, `mancha_alvo`, `mosaico`, `septoria`); `saudaveis` = `true`/`false` (padrão `false`).
- Área máxima: 2° nos pontos, 12° no resumo. No máximo 300 pontos (os mais recentes); acima disso `truncado: true`.
- **Privacidade**: conta em modo anônimo aparece no **centro do município** (`precisao: "municipio"`), e o filtro de área também usa o centro, nunca o ponto exato (senão estreitar a área revelaria a lavoura). Nenhum campo identifica autor ou terreno. Inconclusivos nunca aparecem.

Testes: `scripts/smoke-mapa.http` (roteiro manual) e **`scripts/visualizar-busca.html`**, que desenha a busca num mapa do OpenStreetMap no navegador (abrir o arquivo com a API rodando e entrar com uma conta demo). Tem um modo de teste de triangulação.

Cada registro do feed traz também `total_comentarios`.

## Comentários nas ocorrências

```txt
GET    /registros/:id/comentarios            → 200 { comentarios: [comentario] }, do mais antigo ao mais novo
POST   /registros/:id/comentarios  { texto } → 201 comentario
DELETE /comentarios/:id                      → 204
```

- Login obrigatório. Só em ocorrências que o mapa mostra (não inconclusivas, com posição exibida), inclusive as saudáveis; as outras dão 404.
- `texto` de 1 a 500 caracteres, depois do `trim`. Sem edição.
- Cada comentário traz `papel` (`autor_registro` ou `produtor`) e `meu`, **nunca** nome nem `id_user`.
- Só o autor exclui o próprio comentário; o de outra pessoa dá 404. Comentar não altera o diagnóstico salvo.

Roteiro de teste manual: `scripts/smoke-comentarios.http`.

## Tela Início: registros do próprio usuário

```txt
GET /registros/meus?dias=   → 200 [registro]   (os mais recentes primeiro)
```

- Login obrigatório. `dias` inteiro de 1 a 365 (padrão 30). Só os registros de quem pede, inclusive inconclusivos e de terrenos arquivados, com o ponto exato. No máximo 500.

## Inferência

```txt
POST /infer
```

Público (sem autenticação) — atende o modo convidado do app.

Recebe `multipart/form-data` com a imagem no campo `image` (JPEG, PNG, WEBP ou BMP, até 8 MB).

### Testar com curl

```bash
curl -X POST http://localhost:3080/infer -F "image=@./teste.jpg"
```

No Windows PowerShell, use `curl.exe`.

### Resposta

```json
{
  "ok": true,
  "predictedClass": "septoria",
  "predictedIndex": 4,
  "confidence": 0.6351,
  "topPredictions": [
    { "class": "septoria", "index": 4, "confidence": 0.6351 },
    { "class": "ferrugem", "index": 0, "confidence": 0.3647 },
    { "class": "mosaico", "index": 2, "confidence": 0.0000251 }
  ]
}
```

---

## Banco de dados

Postgres 16 com PostGIS. O schema é criado por migrations do Knex (uma por entidade) e os catálogos por seeds — ambos rodam do zero, em ordem, sem passo manual.

Colunas geográficas: `terreno.localizacao`, `registro_doenca.localizacao` e `estacao_inmet.localizacao`, todas `geometry(Point, 4326)` com índice GIST.

### Consultas espaciais: sempre em `::geography`

`ST_Distance` sobre `geometry(4326)` devolve **graus**, não metros — o que parece funcionar e dá resultados errados. Para distâncias reais, faça o cast para `geography`, que trabalha em metros:

```sql
SELECT codigo, nome,
       ST_Distance(localizacao::geography, ponto::geography) / 1000 AS dist_km
FROM estacao_inmet
WHERE ST_DWithin(localizacao::geography, ponto::geography, 50000)  -- 50 km
ORDER BY localizacao <-> ponto;                                     -- usa o índice GIST
```

Atenção também à ordem dos argumentos: `ST_MakePoint(longitude, latitude)` — longitude primeiro.

### Estações do INMET

A API do INMET fornece dados **por estação**, não por coordenada — por isso o catálogo (`estacao_inmet`) fica no banco, e o cruzamento com o clima começa por achar a estação mais próxima.

Duas armadilhas já mapeadas:

- A API do INMET **retorna corpo vazio sem header `User-Agent`**.
- Nem toda estação está coletando: a coluna `situacao` guarda `Operante`/`Pane`. Das 98 estações do RS, 19 estão em pane — e em Pelotas, por exemplo, as três estações mais próximas (7 km, 38 km, 53 km) estão todas em pane, sendo a primeira operante a 57 km. Qualquer lookup de "estação mais próxima" precisa filtrar por `situacao` e ter raio de fallback.

## Observações importantes

A arquitetura da CNN definida em `python/inference_worker.py` precisa ser **idêntica** à usada no treinamento do `.pth` — se você alterar a rede ao treinar, atualize a classe `CNN` nesse arquivo, senão o `load_state_dict` falha.

Os nomes das classes vêm do próprio checkpoint (chave `classes`). Se o `.pth` não trouxer essa lista, a API responde com nomes genéricos (`classe_indice_N_sem_nome_no_checkpoint`).

---

## Documentação do projeto

O histórico de versões e o plano da atualização em andamento estão em [`docs/`](./docs) — veja `docs/README.md`.

O schema do banco (tabelas, relações, índices, regras de exclusão) está descrito em [`docs/banco-de-dados.md`](./docs/banco-de-dados.md).
