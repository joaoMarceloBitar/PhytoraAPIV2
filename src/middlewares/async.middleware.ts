import type { NextFunction, Request, RequestHandler, Response } from 'express';

/**
 * O Express 4 não captura rejeições de handlers async — o erro sumiria e a
 * requisição ficaria pendurada. Este wrapper encaminha para o tratador de erros.
 */
export function assincrono(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    handler(req, res, next).catch(next);
  };
}
