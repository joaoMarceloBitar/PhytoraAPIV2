import { Router } from 'express';

import { authRoutes } from './auth.routes';
import { inferenceRoutes } from './inference.routes';

export const routes = Router();

routes.use(authRoutes);
routes.use(inferenceRoutes);
