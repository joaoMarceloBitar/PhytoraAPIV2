import type { NextFunction, Request, Response } from 'express';
import { MulterError } from 'multer';
import { ZodError } from 'zod';

import { ErroDeCampo, ErroHttp } from '../erros';

export function tratadorDeErros(
  erro: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
): Response {
  if (erro instanceof ErroDeCampo) {
    return res.status(400).json({
      ok: false,
      error: 'Dados inválidos.',
      detalhes: [{ campo: erro.campo, mensagem: erro.message }],
    });
  }

  if (erro instanceof ErroHttp) {
    return res.status(erro.status).json({
      ok: false,
      error: erro.message,
    });
  }

  if (erro instanceof ZodError) {
    return res.status(400).json({
      ok: false,
      error: 'Dados inválidos.',
      detalhes: erro.issues.map((problema) => ({
        campo: problema.path.join('.'),
        mensagem: problema.message,
      })),
    });
  }

  // Erros do upload (ex: arquivo grande demais) e JSON malformado no corpo
  // são culpa de quem chamou — mantém o 400 que a v1 já devolvia.
  if (erro instanceof MulterError) {
    return res.status(400).json({ ok: false, error: erro.message });
  }

  if (erro instanceof SyntaxError && 'body' in erro) {
    return res.status(400).json({ ok: false, error: 'JSON malformado.' });
  }

  console.error(erro);

  return res.status(500).json({
    ok: false,
    error: 'Erro interno do servidor.',
  });
}
