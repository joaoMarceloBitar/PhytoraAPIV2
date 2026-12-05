import { Router } from 'express';

import {
  deleteComentario,
  getComentarios,
  postComentario,
} from '../controllers/comentarios.controller';
import { comentarioInput } from '../dtos/comentario.dto';
import { assincrono } from '../middlewares/async.middleware';
import { exigirAutenticacao } from '../middlewares/auth.middleware';
import { validar } from '../middlewares/validar.middleware';

export const comentariosRoutes = Router();

// Só quem está logado lê e escreve comentários.
comentariosRoutes.get('/registros/:id/comentarios', exigirAutenticacao, assincrono(getComentarios));
comentariosRoutes.post(
  '/registros/:id/comentarios',
  exigirAutenticacao,
  validar(comentarioInput),
  assincrono(postComentario),
);
comentariosRoutes.delete('/comentarios/:id', exigirAutenticacao, assincrono(deleteComentario));
