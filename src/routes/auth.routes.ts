import { Router } from 'express';

import {
  getMe,
  patchMe,
  postLogin,
  postLogout,
  postRefresh,
  postRegistrar,
} from '../controllers/auth.controller';
import {
  atualizarPerfilInput,
  loginInput,
  logoutInput,
  refreshInput,
  registrarInput,
} from '../dtos/auth.dto';
import { assincrono } from '../middlewares/async.middleware';
import { exigirAutenticacao } from '../middlewares/auth.middleware';
import { validar } from '../middlewares/validar.middleware';

export const authRoutes = Router();

authRoutes.post('/auth/registrar', validar(registrarInput), assincrono(postRegistrar));
authRoutes.post('/auth/login', validar(loginInput), assincrono(postLogin));
authRoutes.post('/auth/refresh', validar(refreshInput), assincrono(postRefresh));
authRoutes.post('/auth/logout', validar(logoutInput), assincrono(postLogout));
authRoutes.get('/auth/me', exigirAutenticacao, assincrono(getMe));
authRoutes.patch(
  '/auth/me',
  exigirAutenticacao,
  validar(atualizarPerfilInput),
  assincrono(patchMe),
);
