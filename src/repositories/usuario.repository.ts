import { db } from '../db/knex';
import type { Usuario } from '../types/auth.types';

export async function buscarUsuarioPorEmail(email: string): Promise<Usuario | undefined> {
  return db<Usuario>('usuario').where({ email }).first();
}

export async function buscarUsuarioPorId(idUser: string): Promise<Usuario | undefined> {
  return db<Usuario>('usuario').where({ id_user: idUser }).first();
}

export async function criarUsuario(dados: {
  nome: string;
  email: string;
  senha_hash: string;
}): Promise<Usuario> {
  const [usuario] = await db<Usuario>('usuario').insert(dados).returning('*');
  return usuario!;
}
