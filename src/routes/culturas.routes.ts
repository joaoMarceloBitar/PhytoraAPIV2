import { Router } from 'express';

import { getCulturas } from '../controllers/culturas.controller';
import { assincrono } from '../middlewares/async.middleware';

export const culturasRoutes = Router();

culturasRoutes.get('/culturas', assincrono(getCulturas));
