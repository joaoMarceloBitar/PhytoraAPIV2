import type { Request, Response } from 'express';

import type {
  CulturaPlantadaInput,
  EditarCulturaPlantadaInput,
  EncerrarCulturaPlantadaInput,
} from '../dtos/cultura-plantada.dto';
import * as culturaPlantadaService from '../services/cultura-plantada.service';
import { idDaRota } from './parametros';

const idCulturaPlantada = (req: Request) =>
  idDaRota(req, 'id', 'Cultura plantada não encontrada.');

export async function postCulturaPlantada(req: Request, res: Response): Promise<Response> {
  const cultura = await culturaPlantadaService.adicionar(
    idDaRota(req, 'id_terreno', 'Terreno não encontrado.'),
    req.body as CulturaPlantadaInput,
    req.usuario!.id_user,
  );
  return res.status(201).json(cultura);
}

export async function putCulturaPlantada(req: Request, res: Response): Promise<Response> {
  const cultura = await culturaPlantadaService.editar(
    idCulturaPlantada(req),
    req.body as EditarCulturaPlantadaInput,
    req.usuario!.id_user,
  );
  return res.json(cultura);
}

export async function postEncerrarCulturaPlantada(
  req: Request,
  res: Response,
): Promise<Response> {
  const cultura = await culturaPlantadaService.encerrar(
    idCulturaPlantada(req),
    req.body as EncerrarCulturaPlantadaInput,
    req.usuario!.id_user,
  );
  return res.json(cultura);
}
