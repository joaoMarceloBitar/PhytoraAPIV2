import crypto from 'node:crypto';

import jwt from 'jsonwebtoken';

import { env } from '../config/env';
import { ErroNaoAutorizado } from '../erros';
import type { UsuarioAutenticado } from '../types/auth.types';

const ALGORITMO = 'HS256';

export function gerarAccessToken(idUser: string): string {
  return jwt.sign({}, env.AUTH.JWT_SECRET, {
    algorithm: ALGORITMO,
    subject: idUser,
    expiresIn: Math.round(env.AUTH.ACCESS_TOKEN_MINUTOS * 60),
  });
}

export function verificarAccessToken(token: string): UsuarioAutenticado {
  try {
    const payload = jwt.verify(token, env.AUTH.JWT_SECRET, {
      algorithms: [ALGORITMO],
    });

    if (typeof payload === 'string' || !payload.sub) {
      throw new ErroNaoAutorizado('Token inválido.');
    }

    return { id_user: payload.sub };
  } catch (erro) {
    if (erro instanceof jwt.TokenExpiredError) {
      throw new ErroNaoAutorizado('Token expirado.');
    }
    throw new ErroNaoAutorizado('Token inválido.');
  }
}

export function gerarRefreshToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashRefreshToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function calcularExpiracaoRefresh(): Date {
  const dias = env.AUTH.REFRESH_TOKEN_DIAS;
  return new Date(Date.now() + dias * 24 * 60 * 60 * 1000);
}
