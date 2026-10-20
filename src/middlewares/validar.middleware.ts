import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';

/**
 * Valida `req.body` com o schema Zod e o substitui pelo valor já tratado
 * (ex: email normalizado). Se falhar, o ZodError vai para o tratador de erros.
 */
export function validar(schema: ZodType) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    req.body = schema.parse(req.body ?? {});
    next();
  };
}
