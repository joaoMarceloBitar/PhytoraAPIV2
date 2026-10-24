import cors from 'cors';
import express, { type Express } from 'express';

import { env } from './config/env';
import { ROTA_FOTOS } from './infra/fotos';
import { tratadorDeErros } from './middlewares/error.middleware';
import { routes } from './routes';

export function criarApp(): Express {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '15mb' }));

  // Fotos dos registros. Públicas de propósito (vão para o mapa), com nome
  // aleatório e conteúdo que nunca muda: o cliente pode guardar em cache.
  app.use(ROTA_FOTOS, express.static(env.FOTOS_DIR, { immutable: true, maxAge: '365d' }));

  app.use(routes);

  app.use(tratadorDeErros);

  return app;
}
