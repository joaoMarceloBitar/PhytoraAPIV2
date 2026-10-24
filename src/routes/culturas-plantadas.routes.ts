import { Router } from 'express';

import {
  postCulturaPlantada,
  postEncerrarCulturaPlantada,
  putCulturaPlantada,
} from '../controllers/culturas-plantadas.controller';
import {
  culturaPlantadaInput,
  editarCulturaPlantadaInput,
  encerrarCulturaPlantadaInput,
} from '../dtos/cultura-plantada.dto';
import { assincrono } from '../middlewares/async.middleware';
import { exigirAutenticacao } from '../middlewares/auth.middleware';
import { validar } from '../middlewares/validar.middleware';

export const culturasPlantadasRoutes = Router();

culturasPlantadasRoutes.post(
  '/terrenos/:id_terreno/culturas-plantadas',
  exigirAutenticacao,
  validar(culturaPlantadaInput),
  assincrono(postCulturaPlantada),
);
culturasPlantadasRoutes.put(
  '/culturas-plantadas/:id',
  exigirAutenticacao,
  validar(editarCulturaPlantadaInput),
  assincrono(putCulturaPlantada),
);
// Rota própria (e não um PUT com `encerrada_em`) porque não existe o caminho
// de volta: cultura encerrada não reabre.
culturasPlantadasRoutes.post(
  '/culturas-plantadas/:id/encerrar',
  exigirAutenticacao,
  validar(encerrarCulturaPlantadaInput),
  assincrono(postEncerrarCulturaPlantada),
);
