import { Router } from 'express';

import {
  getFeed,
  getMeusRegistros,
  getRegistro,
  getRegistrosDoTerreno,
  getResumo,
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
// Feed do mapa. /registros/resumo e /registros/meus antes de /registros/:id,
// senão "resumo" e "meus" seriam lidos como id.
registrosRoutes.get('/registros', exigirAutenticacao, assincrono(getFeed));
registrosRoutes.get('/registros/resumo', exigirAutenticacao, assincrono(getResumo));
registrosRoutes.get('/registros/meus', exigirAutenticacao, assincrono(getMeusRegistros));
registrosRoutes.get('/registros/:id', exigirAutenticacao, assincrono(getRegistro));
registrosRoutes.get(
  '/terrenos/:id/registros',
  exigirAutenticacao,
  assincrono(getRegistrosDoTerreno),
);
