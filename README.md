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
│   │   └── seeds/                      # catálogos: culturas, doenças, estações do INMET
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
│   └── smoke-auth.http                 # roteiro de teste manual da autenticação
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
npm run seed         # carrega culturas, doenças e estações do INMET
```

O container publica a porta **5433** no host (e não 5432) para não colidir com um PostgreSQL instalado nativamente na máquina — é a porta que o `.env` já aponta.

Outros comandos:

```bash
npm run db:down             # para o container (mantém os dados)
npm run db:reset            # apaga o volume e recria o banco do zero
npm run migrate:rollback    # desfaz o último lote de migrations
npm run migrate:status      # lista migrations aplicadas/pendentes
npm run inmet:estacoes      # atualiza o catálogo de estações do INMET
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
