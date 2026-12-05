# Pendências da API

> Recapitulação em 2026-10-24, no fechamento das etapas 4 e 5. Atualizado em 2026-10-27 com a etapa 6. Só o lado da API; a visão completa (app, ambiente, testes) está no `docs/pendencias.md` do repositório do app.

## Validado

- Etapa 4: os 29 passos do `scripts/smoke-terrenos.http`, mais concorrência de nome e de cultura.
- Etapa 5: 28 passos (registro pela câmera e pela galeria, modo anônimo, erros, foto pela URL, temporários limpos), roteiro em `scripts/smoke-registros.http`.
- Etapa 6: 33 passos automáticos do feed do mapa (filtros, resumo, truncado, entrada inválida e privacidade, inclusive triangulação), roteiro em `scripts/smoke-mapa.http` e visualizador em `scripts/visualizar-busca.html`.
- Comentários nas ocorrências (2026-12-05): 25 passos automáticos (papel, `meu`, ordem, `trim`, limites de 0/500/501 caracteres, 401, 404 para inconclusivo/inexistente/não-UUID, exclusão só pelo autor, saudável aceita, `total_comentarios` no feed, diagnóstico intacto), roteiro em `scripts/smoke-comentarios.http`. Feed do mapa sem regressão (127 pontos = soma do resumo, filtros e privacidade).
- `/infer` igual ao baseline (`septoria`, 0,6352) depois de cada etapa.

## Falta conferir

- **EXIF das fotos**: o app regrava a foto antes do envio, o que deve descartar os metadados. Conferir numa foto real enviada pelo app (comando no `como-testar.md` do app). Se o EXIF sobreviver, limpar na API (decisão Q8 da etapa 5).

## Próximas etapas (lado da API)

| Etapa | O que falta |
|---|---|
| **8. Clima e risco** | **A API pública do INMET não devolve mais dados horários** (`/estacao/{ini}/{fim}/{cod}` responde 204; a rota `/token/...` existe). Recomendação: Open-Meteo atrás de `infra/clima` e pedir a chave ao INMET (cadastro.act@inmet.gov.br) para comparar. Depois: tabela `leitura_clima`, regra por doença configurável, cálculo assíncrono após o `POST /registros`, `notificacao` sem repetir terreno + doença na janela. O ponto exato de contas anônimas entra no cálculo, sem ser exibido |
| **9a. Alertas** | `GET /notificacoes`, contador de não lidas, `PATCH /notificacoes/:id` |
| **9b. Push** | token de push na `sessao`, envio pelo Expo Push Service, recibos e limpeza de tokens inválidos |

## Dívidas técnicas

- Testes automatizados (hoje só roteiros `.http`). Os passos de privacidade do feed (P1–P8 da etapa 6) são os primeiros candidatos a teste de integração.
- Feed do mapa: se o volume crescer, trocar a CTE com `CASE` por um `UNION ALL` de dois ramos indexados (hoje 0,45 ms). O enum de doenças do `feedQuery` é fixo (só soja); validar contra o catálogo quando houver outra cultura.
- Contorno do município para a exibição anônima (`GET /municipios/:codigo/contorno`, simplificado), quando a mudança de UI pedir.
- Limite de tentativas de login (adiado na etapa 2).
- Comentários: sem moderação nem denúncia, sem limite de envios por minuto, sem notificação ao autor do registro (depende das etapas 9a/9b) e sem paginação da conversa (hoje volta inteira, o que serve para algumas dezenas por ocorrência).
- Fotos em disco local (`.runtime/fotos`): trocar por S3/R2 quando houver deploy (a interface `infra/fotos.ts` já permite).
- Boa Esperança do Norte/MT não tem contorno na malha do IBGE atual; rodar `npm run ibge:municipios` quando sair uma malha nova.
