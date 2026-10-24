import type { Request, Response } from 'express';

import type { TerrenoInput } from '../dtos/terreno.dto';
import * as terrenoService from '../services/terreno.service';
import { idDaRota } from './parametros';

// O corpo já chega validado e tipado pelo middleware `validar(schema)`, e
// `req.usuario` pelo `exigirAutenticacao`.

const idTerreno = (req: Request) => idDaRota(req, 'id', 'Terreno não encontrado.');

export async function getTerrenos(req: Request, res: Response): Promise<Response> {
  return res.json(await terrenoService.listar(req.usuario!.id_user));
}

export async function getTerreno(req: Request, res: Response): Promise<Response> {
  return res.json(await terrenoService.buscar(idTerreno(req), req.usuario!.id_user));
}

export async function postTerreno(req: Request, res: Response): Promise<Response> {
  const terreno = await terrenoService.criar(req.body as TerrenoInput, req.usuario!.id_user);
  return res.status(201).json(terreno);
}

export async function putTerreno(req: Request, res: Response): Promise<Response> {
  const terreno = await terrenoService.atualizar(
    idTerreno(req),
    req.body as TerrenoInput,
    req.usuario!.id_user,
  );
  return res.json(terreno);
}

export async function deleteTerreno(req: Request, res: Response): Promise<Response> {
  await terrenoService.arquivar(idTerreno(req), req.usuario!.id_user);
  return res.status(204).send();
}
