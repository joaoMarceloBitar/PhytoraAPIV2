import { Router } from 'express';

import {
  deleteTerreno,
  getTerreno,
  getTerrenos,
  postTerreno,
  putTerreno,
} from '../controllers/terrenos.controller';
import { terrenoInput } from '../dtos/terreno.dto';
import { assincrono } from '../middlewares/async.middleware';
import { exigirAutenticacao } from '../middlewares/auth.middleware';
import { validar } from '../middlewares/validar.middleware';

export const terrenosRoutes = Router();

terrenosRoutes.get('/terrenos', exigirAutenticacao, assincrono(getTerrenos));
terrenosRoutes.post('/terrenos', exigirAutenticacao, validar(terrenoInput), assincrono(postTerreno));
terrenosRoutes.get('/terrenos/:id', exigirAutenticacao, assincrono(getTerreno));
terrenosRoutes.put('/terrenos/:id', exigirAutenticacao, validar(terrenoInput), assincrono(putTerreno));
terrenosRoutes.delete('/terrenos/:id', exigirAutenticacao, assincrono(deleteTerreno));
