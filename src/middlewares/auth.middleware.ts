import type { NextFunction, Request, Response } from 'express';

import { ErroNaoAutorizado } from '../erros';
import { verificarAccessToken } from '../services/token.service';

/** Exige `Authorization: Bearer <access_token>` e injeta `req.usuario`. */
export function exigirAutenticacao(req: Request, _res: Response, next: NextFunction): void {
  const [esquema, token] = req.headers.authorization?.split(' ') ?? [];

  if (esquema !== 'Bearer' || !token) {
    throw new ErroNaoAutorizado('Token de acesso ausente.');
  }

  req.usuario = verificarAccessToken(token);
  next();
}
