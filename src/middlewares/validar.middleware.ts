import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';

export function validar(schema: ZodType) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    req.body = schema.parse(req.body ?? {});
    next();
  };
}
