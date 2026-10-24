import type { Request, Response } from 'express';

import type {
  AtualizarPerfilInput,
  LoginInput,
  LogoutInput,
  RefreshInput,
  RegistrarInput,
} from '../dtos/auth.dto';
import * as authService from '../services/auth.service';

// O corpo já chega validado e tipado pelo middleware `validar(schema)`.

export async function postRegistrar(req: Request, res: Response): Promise<Response> {
  const resultado = await authService.registrar(req.body as RegistrarInput);
  return res.status(201).json(resultado);
}

export async function postLogin(req: Request, res: Response): Promise<Response> {
  const resultado = await authService.login(req.body as LoginInput);
  return res.json(resultado);
}

export async function postRefresh(req: Request, res: Response): Promise<Response> {
  const { refresh_token } = req.body as RefreshInput;
  return res.json(await authService.renovar(refresh_token));
}

export async function postLogout(req: Request, res: Response): Promise<Response> {
  const { refresh_token } = req.body as LogoutInput;
  await authService.logout(refresh_token);
  return res.status(204).send();
}

export async function getMe(req: Request, res: Response): Promise<Response> {
  return res.json(await authService.buscarPerfil(req.usuario!.id_user));
}

export async function patchMe(req: Request, res: Response): Promise<Response> {
  const perfil = await authService.atualizarPerfil(
    req.usuario!.id_user,
    req.body as AtualizarPerfilInput,
  );
  return res.json(perfil);
}
