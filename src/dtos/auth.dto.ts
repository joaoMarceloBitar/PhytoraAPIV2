import { z } from 'zod';

// --- Campos reutilizados ---------------------------------------------------

const email = z
  .string({ error: 'Email é obrigatório.' })
  .trim()
  .toLowerCase()
  .pipe(z.email('Email inválido.'));

// O bcrypt só considera os primeiros 72 bytes da senha e ignora o resto em
// silêncio — por isso o limite é em bytes (acentos ocupam 2), não caracteres.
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

// --- Input -----------------------------------------------------------------

export const registrarInput = z.object({
  nome: z
    .string({ error: 'Nome é obrigatório.' })
    .trim()
    .min(2, 'O nome precisa ter pelo menos 2 caracteres.')
    .max(120, 'Nome longo demais.'),
  email,
  senha,
  device_id: deviceId,
  // Escolha obrigatória no cadastro, sem valor padrão: é a concordância
  // explícita com a forma como os diagnósticos aparecem no mapa.
  modo_anonimo: modoAnonimo,
});
export type RegistrarInput = z.infer<typeof registrarInput>;

export const loginInput = z.object({
  email,
  // No login não se aplica a regra de tamanho: a mensagem tem que ser sempre
  // "email ou senha inválidos", sem dar pista sobre a senha.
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

// --- Output ----------------------------------------------------------------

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
