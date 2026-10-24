import type { Request, Response } from 'express';

import * as culturaService from '../services/cultura.service';

export async function getCulturas(_req: Request, res: Response): Promise<Response> {
  return res.json(await culturaService.listar());
}
