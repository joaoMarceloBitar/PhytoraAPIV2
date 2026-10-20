import type { UsuarioAutenticado } from './auth.types';

declare global {
  namespace Express {
    interface Request {
      /** Preenchido por `exigirAutenticacao` nas rotas protegidas. */
      usuario?: UsuarioAutenticado;
    }
  }
}

export {};
