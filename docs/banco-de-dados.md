# Arquitetura do banco de dados

> Retrato do schema **ao fim da etapa 5** da v2 (16 migrations em `src/db/migrations/`). Ao mudar o schema, atualize este documento junto com a migration.

## Visão geral

- **Postgres + PostGIS**, imagem `postgis/postgis` via `docker-compose.yml`, porta **5433** no host.
- **Knex** como query builder e sistema de migrations/seeds. Só a camada `repositories/` acessa o banco.
- **Chaves primárias UUID** (`gen_random_uuid()`), exceto `estacao_inmet`, que usa o código do próprio INMET. Os IDs circulam publicamente (feed do mapa), e IDs sequenciais permitiriam enumerar registros e usuários de terceiros.
- **Nomes em `snake_case` português**, iguais do banco ao JSON da API e ao app, sem camada de tradução.
- **Coordenadas em `geometry(Point, 4326)`** (WGS 84, o sistema do GPS), com índice GIST em toda coluna espacial.
- **Momentos em `timestamptz`**; datas sem hora (plantio, encerramento) em `date`, que a API devolve como texto `AAAA-MM-DD`.

As tabelas se dividem em quatro grupos:

| Grupo | Tabelas | Quem escreve |
|---|---|---|
| Contas | `usuario`, `sessao` | API (etapa 2 — **em uso**) |
| Propriedades | `terreno`, `terreno_usuario`, `cultura_plantada` | usuário via API (etapa 4 — **em uso**) |
| Catálogos | `cultura`, `doenca`, `estacao_inmet`, `municipio` | seeds (somente leitura para a API) |
| Monitoramento | `registro_doenca`, `notificacao` | API (etapa 5 — **em uso**; notificações na etapa 8) |

Hoje a aplicação escreve em contas, propriedades e registros; os catálogos vêm populados pelos seeds; `notificacao` existe e está vazia, esperando a etapa 8.

## Diagrama

```mermaid
erDiagram
    usuario ||--o{ sessao : "loga em"
    usuario ||--o{ terreno_usuario : "participa de"
    terreno ||--o{ terreno_usuario : "pertence a"
    terreno ||--o{ cultura_plantada : "tem"
    cultura ||--o{ cultura_plantada : "é plantada como"
    cultura ||--o{ doenca : "sofre de"
    usuario ||--o{ registro_doenca : "captura"
    terreno ||--o{ registro_doenca : "local de"
    cultura_plantada ||--o{ registro_doenca : "diagnosticada em"
    doenca |o--o{ registro_doenca : "identificada (nulo = saudável)"
    registro_doenca ||--o{ notificacao : "dispara"
    usuario ||--o{ notificacao : "recebe"
    municipio |o--o{ terreno : "contém (nulo = fora de todos)"
    terreno ||--o{ notificacao : "em risco"

    usuario {
        uuid id_user PK
        text nome
        text email UK
        text senha_hash
        boolean modo_anonimo
        timestamptz criado_em
    }
    sessao {
        uuid id_sessao PK
        uuid id_user FK
        text refresh_token_hash UK
        text refresh_token_hash_anterior UK
        text device_id
        timestamptz criado_em
        timestamptz expira_em
    }
    terreno {
        uuid id_terreno PK
        text nome
        geometry localizacao
        decimal area_hectares
        char codigo_ibge FK "nulo = fora de todos"
        timestamptz criado_em
        timestamptz arquivado_em "nulo = ativo"
    }
    municipio {
        char codigo_ibge PK
        text nome
        char uf
        geometry geometria
    }
    terreno_usuario {
        uuid id_terreno PK, FK
        uuid id_user PK, FK
        text papel
    }
    cultura {
        uuid id_cultura PK
        text nome UK
    }
    doenca {
        uuid id_doenca PK
        uuid id_cultura FK
        text nome
        text chave_modelo
    }
    cultura_plantada {
        uuid id_cultura_plantada PK
        uuid id_terreno FK
        uuid id_cultura FK
        date data_plantio
        text safra
        date encerrada_em "nulo = ativa"
    }
    registro_doenca {
        uuid id_registro PK
        uuid id_user FK
        uuid id_terreno FK
        uuid id_cultura_plantada FK
        uuid id_doenca FK "nulo = folha saudável"
        geometry localizacao
        char codigo_ibge FK
        text foto_url
        text classe_modelo
        double confianca_inferencia
        boolean inconclusivo
        jsonb top_predicoes
        text versao_modelo
        double precisao_gps_m
        text origem_localizacao
        text origem_foto
        timestamptz data_registro
    }
    notificacao {
        uuid id_notificacao PK
        uuid id_user FK
        uuid id_registro_doenca FK
        uuid id_terreno FK
        decimal distancia_km
        text nivel_risco
        boolean lida
        timestamptz criado_em
    }
    estacao_inmet {
        text codigo PK
        text nome
        char uf
        geometry localizacao
        double altitude
        text situacao
        text tipo
        timestamptz data_inicio_operacao
        timestamptz data_fim_operacao
        timestamptz atualizado_em
    }
```

`estacao_inmet` não tem chave estrangeira com nada: a ligação com terrenos e registros é **espacial** (estação mais próxima, via `ST_Distance`), não relacional.

## Tabelas

### Contas

#### `usuario`
| Coluna | Tipo | Regras |
|---|---|---|
| `id_user` | uuid | PK |
| `nome` | text | obrigatório |
| `email` | text | obrigatório, **único**; a API grava sempre em minúsculas e sem espaços |
| `senha_hash` | text | hash **bcrypt** (custo 12); a senha nunca é guardada |
| `modo_anonimo` | boolean | obrigatório, default `true`; escolhido no cadastro, editável no Perfil |
| `criado_em` | timestamptz | default `now()` |

**Modo anônimo** é uma configuração da conta, lida na hora de exibir: ligado, os registros da pessoa aparecem para os outros usuários só pelo município; desligado, pelo ponto exato. Mudar vale para todos os registros, antigos e novos. O ponto exato é sempre guardado e é usado no cálculo de risco, sem ser exibido. Contas criadas antes da coluna ficaram com `true`.

#### `sessao`
Uma linha por aparelho logado. É o que mantém a conta logada no celular.

| Coluna | Tipo | Regras |
|---|---|---|
| `id_sessao` | uuid | PK |
| `id_user` | uuid | FK → `usuario`, **CASCADE** |
| `refresh_token_hash` | text | obrigatório, **único**; SHA-256 do refresh token atual |
| `refresh_token_hash_anterior` | text | **único**, anulável; hash do token trocado na última rotação |
| `device_id` | text | obrigatório; UUID gerado pelo app na primeira abertura |
| `criado_em` | timestamptz | default `now()`; renovado quando um login substitui a sessão |
| `expira_em` | timestamptz | obrigatório; **deslizante**: cada refresh empurra +30 dias |

Restrição `UNIQUE (id_user, device_id)`: login no mesmo aparelho substitui a sessão em vez de criar outra.

Por que essas colunas:
- **Só o hash, e SHA-256 em vez de bcrypt.** Quem rouba o banco não consegue usar os tokens. Como o token tem 256 bits aleatórios, força bruta é inviável mesmo com um hash rápido, e o SHA-256 é determinístico, o que permite achar a sessão por índice. Com bcrypt, cada hash sai diferente e essa busca não seria possível.
- **`refresh_token_hash_anterior`** detecta reuso: se um token já trocado for apresentado de novo, alguém tem uma cópia dele, e a sessão é apagada.

### Propriedades

#### `terreno`
| Coluna | Tipo | Regras |
|---|---|---|
| `id_terreno` | uuid | PK |
| `nome` | text | obrigatório |
| `localizacao` | geometry(Point, 4326) | obrigatório; índice **GIST** `terreno_localizacao_idx` |
| `area_hectares` | decimal(10,2) | opcional; a API aceita de 0 (exclusivo) a 100.000 |
| `codigo_ibge` | char(7) | FK → `municipio`, **RESTRICT**, anulável; calculado pela API a partir da localização |
| `criado_em` | timestamptz | default `now()` |
| `arquivado_em` | timestamptz | anulável; preenchido quando o usuário "exclui" o terreno |

O terreno não tem dono direto: a posse fica em `terreno_usuario`.

**Excluir = arquivar.** O `DELETE /terrenos/:id` preenche `arquivado_em` e encerra as culturas ativas. O terreno some das listas e das consultas do dono, mas a linha fica, porque os `registro_doenca` feitos nele são dados públicos do mapa.

**Nome único por usuário, só entre os ativos**, sem diferenciar maiúsculas. Como o nome fica aqui e o dono em `terreno_usuario`, nenhum índice cobre a regra: a API checa dentro de uma transação, com um `pg_advisory_xact_lock` por usuário para que dois cadastros simultâneos não passem juntos.

#### `terreno_usuario`
Tabela de ligação N:N: um terreno pode ter vários usuários, e um usuário, vários terrenos.

| Coluna | Tipo | Regras |
|---|---|---|
| `id_terreno` | uuid | PK composta, FK → `terreno`, **CASCADE** |
| `id_user` | uuid | PK composta, FK → `usuario`, **CASCADE**; índice próprio |
| `papel` | text | default `'proprietario'` |

O N:N já deixa pronto o compartilhamento de um terreno (ex: agrônomo, sócio), embora nesta versão só exista o papel `proprietario`.

#### `cultura_plantada`
O que está plantado num terreno, em qual safra.

| Coluna | Tipo | Regras |
|---|---|---|
| `id_cultura_plantada` | uuid | PK |
| `id_terreno` | uuid | FK → `terreno`, **CASCADE** |
| `id_cultura` | uuid | FK → `cultura`, **RESTRICT** |
| `data_plantio` | date | obrigatório; a API não aceita data futura |
| `safra` | text | obrigatório, formato `2025/2026`; calculada pela data de plantio se o app não mandar |
| `encerrada_em` | date | anulável; **nulo = ativa**. Entre a data de plantio e hoje |

Índices:
- `cultura_plantada_ativa_unica`: **único parcial** em `(id_terreno, id_cultura) WHERE encerrada_em IS NULL`. A mesma cultura não fica ativa duas vezes no mesmo terreno, mas pode voltar depois de encerrada;
- `id_terreno`, para o histórico do terreno.

Cultura plantada não é apagada nem reaberta: só editada (data e safra) e encerrada.

Regra da safra: plantio de julho a dezembro abre a safra do ano (`2025/2026`); de janeiro a junho pertence à que começou no ano anterior.

### Catálogos

#### `cultura`
| Coluna | Tipo | Regras |
|---|---|---|
| `id_cultura` | uuid | PK |
| `nome` | text | **único** |

Seed `01_culturas`: `soja`, `arroz`, `milho`, `trigo`, `fumo`.

#### `doenca`
| Coluna | Tipo | Regras |
|---|---|---|
| `id_doenca` | uuid | PK |
| `id_cultura` | uuid | FK → `cultura`, **CASCADE** |
| `nome` | text | nome de exibição (ex: `Ferrugem Asiática`) |
| `chave_modelo` | text | classe exata que a CNN devolve (ex: `ferrugem`) |

Restrição `UNIQUE (id_cultura, chave_modelo)`.

`chave_modelo` faz a ponte entre o resultado da inferência e esta tabela, sem adivinhar correspondência por manipulação de texto.

Seed `02_doencas` cadastra **só a soja**, a única cultura com modelo treinado:

| `nome` | `chave_modelo` |
|---|---|
| Ferrugem Asiática | `ferrugem` |
| Mancha-alvo | `mancha_alvo` |
| Mosaico | `mosaico` |
| Septoria | `septoria` |

A quinta classe do modelo, `saudavel`, **não é doença** e por isso não tem linha aqui (ver `registro_doenca.id_doenca`).

#### `estacao_inmet`
| Coluna | Tipo | Regras |
|---|---|---|
| `codigo` | text | PK — código do INMET (ex: `A801`), chave natural estável |
| `nome` | text | obrigatório |
| `uf` | char(2) | obrigatório; índice próprio |
| `localizacao` | geometry(Point, 4326) | obrigatório; índice **GIST** |
| `altitude` | double precision | opcional |
| `situacao` | text | `Operante` ou `Pane` |
| `tipo` | text | |
| `data_inicio_operacao` / `data_fim_operacao` | timestamptz | |
| `atualizado_em` | timestamptz | default `now()` |

Seed `03_estacoes_inmet`: **674 estações do Brasil inteiro** (515 operantes, 159 em pane), lidas de `src/db/seeds/data/estacoes-inmet.json`. Para atualizar o arquivo, rode `npm run inmet:estacoes`.

O Brasil inteiro, e não só o RS, porque um terreno perto da divisa pode ter a estação mais próxima em outro estado. Como várias estações estão em pane, a busca da estação mais próxima precisa olhar a `situacao`.

#### `municipio`
| Coluna | Tipo | Regras |
|---|---|---|
| `codigo_ibge` | char(7) | PK — código do IBGE (ex: `4316907`, Santa Maria/RS) |
| `nome` | text | obrigatório |
| `uf` | char(2) | obrigatório |
| `geometria` | geometry(MultiPolygon, 4326) | obrigatório; índice **GIST** `municipio_geometria_idx` |

Seed `04_municipios`: **5.570 municípios** com o contorno de qualidade *intermediária* da API de malhas do IBGE (cerca de 100 pontos por município), lidos de `src/db/seeds/data/municipios-ibge.json.gz` (3 MB). Para atualizar o arquivo, rode `npm run ibge:municipios`. A qualidade *mínima* foi descartada porque erra o município de terrenos a algumas centenas de metros da divisa.

O seed passa cada contorno por `ST_MakeValid`, porque a simplificação da malha pode gerar polígonos inválidos, e neles o `ST_Covers` falha.

Como o município de um terreno é encontrado: primeiro o que **contém** o ponto (`ST_Covers`, pelo índice); se nenhum contém (litoral, fresta entre contornos vizinhos), o mais próximo **até 5 km**; além disso, nulo (ex: terreno fora do Brasil).

### Monitoramento

#### `registro_doenca`
Cada diagnóstico salvo: uma foto, um ponto no mapa e um resultado.

| Coluna | Tipo | Regras |
|---|---|---|
| `id_registro` | uuid | PK |
| `id_user` | uuid | FK → `usuario`, **RESTRICT**; quem tirou a foto |
| `id_terreno` | uuid | FK → `terreno`, **RESTRICT** |
| `id_cultura_plantada` | uuid | FK → `cultura_plantada`, **RESTRICT** |
| `id_doenca` | uuid | FK → `doenca`, **RESTRICT**, **anulável**: nulo = folha saudável |
| `localizacao` | geometry(Point, 4326) | obrigatório; ponto exato: GPS da foto ou o ponto do terreno (ver `origem_localizacao`) |
| `codigo_ibge` | char(7) | FK → `municipio`, **RESTRICT**, anulável; município do ponto, usado na exibição anônima |
| `foto_url` | text | obrigatório; URL pública relativa à API (`/fotos/AAAA/MM/<uuid>.jpg`) |
| `classe_modelo` | text | obrigatório; classe exata da CNN, inclusive `saudavel` |
| `confianca_inferencia` | double precision | obrigatório |
| `inconclusivo` | boolean | obrigatório; confiança abaixo de `REGISTRO_CONFIANCA_MINIMA` (0,6). Visível ao dono, fora do mapa público e do risco |
| `top_predicoes` | jsonb | obrigatório; as 3 classes mais prováveis, como a CNN devolve |
| `versao_modelo` | text | obrigatório; 12 primeiros caracteres do SHA-256 do `.pth` |
| `precisao_gps_m` | double precision | anulável; só quando o ponto veio do GPS |
| `origem_localizacao` | text | `gps` ou `terreno` (CHECK) |
| `origem_foto` | text | `camera` ou `galeria` (CHECK); galeria usa sempre o ponto do terreno |
| `data_registro` | timestamptz | default `now()`: o relógio do servidor ao receber |

Índices:
- `id_user` e `id_terreno`;
- GIST em `localizacao`, para "registros perto daqui";
- `(id_doenca, data_registro DESC)`, para a regra de risco: "mesma doença nos últimos 7 dias";
- `(id_terreno, data_registro DESC)`, para os diagnósticos de um terreno.

Uma folha saudável também vira registro, com `id_doenca` nulo: é evidência de **ausência** de doença naquele ponto, o que também informa o mapa.

#### `notificacao`
Alerta para o dono de um terreno próximo a um registro de doença.

| Coluna | Tipo | Regras |
|---|---|---|
| `id_notificacao` | uuid | PK |
| `id_user` | uuid | FK → `usuario`, **CASCADE**; destinatário |
| `id_registro_doenca` | uuid | FK → `registro_doenca`, **CASCADE**; o que disparou |
| `id_terreno` | uuid | FK → `terreno`, **CASCADE**; o terreno em risco |
| `distancia_km` | decimal(8,3) | obrigatório |
| `nivel_risco` | text | obrigatório |
| `lida` | boolean | default `false` |
| `criado_em` | timestamptz | default `now()` |

Índice `(id_user, lida)` para a lista de notificações e o contador de não lidas.

## O que acontece ao apagar

| Ao apagar… | Efeito |
|---|---|
| `usuario` | apaga suas `sessao`, `terreno_usuario` e `notificacao`. **Bloqueado** se ele tiver algum `registro_doenca`: os registros alimentam o mapa de todo mundo e não podem sumir em cascata. Os `terreno` dele **não** são apagados: ficam sem dono, e a futura exclusão de conta precisa tratar isso. |
| `terreno` | **bloqueado** se houver `registro_doenca` no terreno. Senão apaga `terreno_usuario`, `cultura_plantada` e as `notificacao` que apontam para ele. A API nunca apaga: arquiva (`arquivado_em`) |
| `cultura_plantada` | **bloqueado** se houver `registro_doenca` nela |
| `municipio` | **bloqueado** se algum `terreno` apontar para ele |
| `registro_doenca` | apaga as `notificacao` que ele disparou |
| `cultura` | **bloqueado** se houver `cultura_plantada`; senão apaga suas `doenca` |
| `doenca` | **bloqueado** se houver `registro_doenca` apontando para ela |

## Consultas espaciais

- **Sempre converter para `::geography`** em `ST_DWithin` e `ST_Distance`. Sobre `geometry(4326)` essas funções trabalham em **graus**, não em metros, e o resultado errado passa despercebido:
  ```sql
  -- terrenos a até 15 km de um ponto
  SELECT id_terreno
  FROM terreno
  WHERE ST_DWithin(localizacao::geography, ST_MakePoint(:lng, :lat)::geography, 15000);
  ```
- **`ST_MakePoint` recebe (longitude, latitude)**, nessa ordem, ao contrário de como coordenadas costumam ser escritas.
- Ao inserir, o ponto precisa do SRID: `ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)`.

## Operação

```bash
npm run db:up            # sobe o container
npm run migrate          # aplica as 16 migrations
npm run seed             # culturas, doenças, estações INMET, municípios (idempotente)
npm run migrate:status   # o que está aplicado
npm run db:reset         # apaga o volume e recria do zero (depois: migrate + seed)
```

- **A migration do PostGIS não tem rollback.** A imagem cria schemas próprios (`tiger`, `topology`) que dependem da extensão, então `DROP EXTENSION` falha, e forçar com `CASCADE` destruiria o que a migration não criou. Para zerar de verdade, use `npm run db:reset`.
- **Os seeds são idempotentes** (`ON CONFLICT`): rodar de novo não duplica nem apaga catálogo já referenciado.
- **Inspecionar à mão:**
  ```bash
  docker exec -it phytora-db psql -U phytora -d phytora
  ```
