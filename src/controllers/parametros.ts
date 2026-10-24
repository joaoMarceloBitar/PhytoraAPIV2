import type { Request } from 'express';
import { z } from 'zod';

import { ErroNaoEncontrado } from '../erros';

const uuid = z.uuid();

/**
 * Id da rota (`:id`), que precisa ser um UUID. Qualquer outra coisa não pode
 * existir no banco, então responde 404 — e evita o erro 500 que o Postgres
 * daria ao comparar texto inválido com uma coluna uuid.
 */
export function idDaRota(req: Request, nome: string, mensagem: string): string {
  const valor = req.params[nome];
  if (!uuid.safeParse(valor).success) throw new ErroNaoEncontrado(mensagem);
  return valor!;
}
