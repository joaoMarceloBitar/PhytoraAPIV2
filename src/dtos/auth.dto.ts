import { z } from 'zod';

const email = z
  .string({ error: 'Email é obrigatório.' })
  .trim()
  .toLowerCase()
  .pipe(z.email('Email inválido.'));

const senha = z
  .string({ error: 'Senha é obrigatória.' })
  .min(8, 'A senha precisa ter pelo menos 8 caracteres.')
  .refine((valor) => Buffer.byteLength(valor, 'utf8') <= 72, {
    message: 'A senha é longa demais (máximo de 72 bytes).',
  });

const deviceId = z
  .string({ error: 'device_id é obrigatório.' })
  .trim()
  .min(1, 'device_id é obrigatório.')
  .max(128, 'device_id longo demais.');

const refreshToken = z
  .string({ error: 'refresh_token é obrigatório.' })
  .min(1, 'refresh_token é obrigatório.');

const modoAnonimo = z.boolean({
  error: 'Escolha como seus diagnósticos aparecem no mapa.',
});

export const registrarInput = z.object({
  nome: z
    .string({ error: 'Nome é obrigatório.' })
    .trim()
    .min(2, 'O nome precisa ter pelo menos 2 caracteres.')
    .max(120, 'Nome longo demais.'),
  email,
  senha,
  device_id: deviceId,
  modo_anonimo: modoAnonimo,
});
export type RegistrarInput = z.infer<typeof registrarInput>;

export const loginInput = z.object({
  email,
  senha: z.string({ error: 'Senha é obrigatória.' }).min(1, 'Senha é obrigatória.'),
  device_id: deviceId,
});
export type LoginInput = z.infer<typeof loginInput>;

export const refreshInput = z.object({
  refresh_token: refreshToken,
});
export type RefreshInput = z.infer<typeof refreshInput>;

export const logoutInput = refreshInput;
export type LogoutInput = RefreshInput;

export const atualizarPerfilInput = z.object({
  modo_anonimo: modoAnonimo,
});
export type AtualizarPerfilInput = z.infer<typeof atualizarPerfilInput>;

export interface UsuarioOutput {
  id_user: string;
  nome: string;
  email: string;
  modo_anonimo: boolean;
}

export interface AuthOutput {
  access_token: string;
  refresh_token: string;
  usuario: UsuarioOutput;
}

export interface RefreshOutput {
  access_token: string;
  refresh_token: string;
}
