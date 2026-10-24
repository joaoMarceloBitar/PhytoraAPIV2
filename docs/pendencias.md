# Pendências da API

> Recapitulação em 2026-10-24, no fechamento das etapas 4 e 5. Só o lado da API; a visão completa (app, ambiente, testes) está no `docs/pendencias.md` do repositório do app.

## Validado

- Etapa 4: os 29 passos do `scripts/smoke-terrenos.http`, mais concorrência de nome e de cultura.
- Etapa 5: 28 passos (registro pela câmera e pela galeria, modo anônimo, erros, foto pela URL, temporários limpos), roteiro em `scripts/smoke-registros.http`.
- `/infer` igual ao baseline (`septoria`, 0,6352) depois de cada etapa.

## Falta conferir

- **EXIF das fotos**: o app regrava a foto antes do envio, o que deve descartar os metadados. Conferir numa foto real enviada pelo app (comando no `como-testar.md` do app). Se o EXIF sobreviver, limpar na API (decisão Q8 da etapa 5).

## Próximas etapas (lado da API)

| Etapa | O que falta |
|---|---|
| **6. Consulta espacial** | `GET /registros` por área (bbox) e por raio, com filtros de período, doença e saudáveis; resumo por município para o panorama; visão pública do registro (sem autor; conta anônima → só o município, ponto exato nunca exposto; inconclusivos fora). O app já tem a tela pronta, consumindo a interface `FonteRegistros`. Perguntas a decidir: contorno do município na resposta, distância calculada aqui ou no app, período padrão, limite por consulta, seed de demonstração |
| **8. Clima e risco** | **A API pública do INMET não devolve mais dados horários** (`/estacao/{ini}/{fim}/{cod}` responde 204; a rota `/token/...` existe). Recomendação: Open-Meteo atrás de `infra/clima` e pedir a chave ao INMET (cadastro.act@inmet.gov.br) para comparar. Depois: tabela `leitura_clima`, regra por doença configurável, cálculo assíncrono após o `POST /registros`, `notificacao` sem repetir terreno + doença na janela. O ponto exato de contas anônimas entra no cálculo, sem ser exibido |
| **9a. Alertas** | `GET /notificacoes`, contador de não lidas, `PATCH /notificacoes/:id` |
| **9b. Push** | token de push na `sessao`, envio pelo Expo Push Service, recibos e limpeza de tokens inválidos |

## Dívidas técnicas

- Testes automatizados (hoje só roteiros `.http`).
- Limite de tentativas de login (adiado na etapa 2).
- Fotos em disco local (`.runtime/fotos`): trocar por S3/R2 quando houver deploy (a interface `infra/fotos.ts` já permite).
- Boa Esperança do Norte/MT não tem contorno na malha do IBGE atual; rodar `npm run ibge:municipios` quando sair uma malha nova.
