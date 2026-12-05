import type { Request, Response } from 'express';

import { feedQuery, meusRegistrosQuery } from '../dtos/registro.dto';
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

export async function getMeusRegistros(req: Request, res: Response): Promise<Response> {
  const filtro = meusRegistrosQuery.parse(req.query);
  return res.json(await registroService.listarDoUsuario(filtro, req.usuario!.id_user));
}

// Área máxima de cada consulta, em graus. Os pontos só aparecem com o mapa
// perto (o app troca para o panorama acima de ~0,45°); o panorama cobre o RS.
const AREA_MAXIMA_PONTOS = feedQuery(2);
const AREA_MAXIMA_RESUMO = feedQuery(12);

// A query string é validada aqui: o middleware `validar` só lê o corpo.
export async function getFeed(req: Request, res: Response): Promise<Response> {
  return res.json(await registroService.listarFeed(AREA_MAXIMA_PONTOS.parse(req.query)));
}

export async function getResumo(req: Request, res: Response): Promise<Response> {
  return res.json(await registroService.resumirFeed(AREA_MAXIMA_RESUMO.parse(req.query)));
}
