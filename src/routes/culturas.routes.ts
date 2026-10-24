import { Router } from 'express';

import { getCulturas } from '../controllers/culturas.controller';
import { assincrono } from '../middlewares/async.middleware';

export const culturasRoutes = Router();

// Público: é um catálogo fixo, sem dado de usuário, e o modo convidado do app
// pode precisar dele no futuro.
culturasRoutes.get('/culturas', assincrono(getCulturas));
