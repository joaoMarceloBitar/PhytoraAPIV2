import type { Request, Response } from 'express';

import { ErroHttp } from '../erros';
import * as registroService from '../services/registro.service';
import { idDaRota } from './parametros';

export async function postRegistro(req: Request, res: Response): Promise<Response> {
  if (!req.file) throw new ErroHttp(400, 'Imagem não enviada.');

  // O corpo (multipart) é validado pelo service, que também apaga o
  // arquivo temporário se algo der errado.
  const registro = await registroService.registrar(req.file.path, req.body, req.usuario!.id_user);
  return res.status(201).json(registro);
}

export async function getRegistro(req: Request, res: Response): Promise<Response> {
  const id = idDaRota(req, 'id', 'Registro não encontrado.');
  return res.json(await registroService.buscar(id, req.usuario!.id_user));
}

export async function getRegistrosDoTerreno(req: Request, res: Response): Promise<Response> {
  const id = idDaRota(req, 'id', 'Terreno não encontrado.');
  return res.json(await registroService.listarDoTerreno(id, req.usuario!.id_user));
}
