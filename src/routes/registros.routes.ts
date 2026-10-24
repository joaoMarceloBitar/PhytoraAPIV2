import { Router } from 'express';

import {
  getRegistro,
  getRegistrosDoTerreno,
  postRegistro,
} from '../controllers/registros.controller';
import { assincrono } from '../middlewares/async.middleware';
import { exigirAutenticacao } from '../middlewares/auth.middleware';
import { upload } from '../middlewares/upload.middleware';

export const registrosRoutes = Router();

// Autenticação antes do upload: sem login, a foto nem chega a ser gravada.
registrosRoutes.post(
  '/registros',
  exigirAutenticacao,
  upload.single('image'),
  assincrono(postRegistro),
);
registrosRoutes.get('/registros/:id', exigirAutenticacao, assincrono(getRegistro));
registrosRoutes.get(
  '/terrenos/:id/registros',
  exigirAutenticacao,
  assincrono(getRegistrosDoTerreno),
);
