import type { Request, Response } from 'express';

import * as comentarioService from '../services/comentario.service';
import { idDaRota } from './parametros';

export async function getComentarios(req: Request, res: Response): Promise<Response> {
  const id = idDaRota(req, 'id', 'Ocorrência não encontrada.');
  return res.json(await comentarioService.listar(id, req.usuario!.id_user));
}

/** O corpo já chega validado por `validar(comentarioInput)`. */
export async function postComentario(req: Request, res: Response): Promise<Response> {
  const id = idDaRota(req, 'id', 'Ocorrência não encontrada.');
  const comentario = await comentarioService.comentar(id, req.body, req.usuario!.id_user);
  return res.status(201).json(comentario);
}

export async function deleteComentario(req: Request, res: Response): Promise<Response> {
  const id = idDaRota(req, 'id', 'Comentário não encontrado.');
  await comentarioService.excluir(id, req.usuario!.id_user);
  return res.status(204).send();
}
