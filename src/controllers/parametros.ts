import type { Request } from 'express';
import { z } from 'zod';

import { ErroNaoEncontrado } from '../erros';

const uuid = z.uuid();

export function idDaRota(req: Request, nome: string, mensagem: string): string {
  const valor = req.params[nome];
  if (!uuid.safeParse(valor).success) throw new ErroNaoEncontrado(mensagem);
  return valor!;
}
