import { Router } from 'express';

import { authRoutes } from './auth.routes';
import { comentariosRoutes } from './comentarios.routes';
import { culturasRoutes } from './culturas.routes';
import { culturasPlantadasRoutes } from './culturas-plantadas.routes';
import { inferenceRoutes } from './inference.routes';
import { registrosRoutes } from './registros.routes';
import { terrenosRoutes } from './terrenos.routes';

export const routes = Router();

routes.use(authRoutes);
routes.use(inferenceRoutes);
routes.use(culturasRoutes);
routes.use(terrenosRoutes);
routes.use(culturasPlantadasRoutes);
routes.use(registrosRoutes);
routes.use(comentariosRoutes);
