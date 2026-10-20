import { db } from '../db/knex';
import type { Sessao } from '../types/auth.types';

/**
 * Cria a sessão do dispositivo ou, se ele já tinha uma, substitui o token
 * dela — uma sessão por (usuário, dispositivo).
 */
export async function salvarSessaoDoDispositivo(dados: {
  id_user: string;
  device_id: string;
  refresh_token_hash: string;
  expira_em: Date;
}): Promise<void> {
  await db<Sessao>('sessao')
    .insert(dados)
    .onConflict(['id_user', 'device_id'])
    .merge({
      refresh_token_hash: dados.refresh_token_hash,
      refresh_token_hash_anterior: null,
      expira_em: dados.expira_em,
      criado_em: new Date(),
    });
}

export async function buscarSessaoPorHash(hash: string): Promise<Sessao | undefined> {
  return db<Sessao>('sessao').where({ refresh_token_hash: hash }).first();
}

export async function buscarSessaoPorHashAnterior(
  hash: string,
): Promise<Sessao | undefined> {
  return db<Sessao>('sessao').where({ refresh_token_hash_anterior: hash }).first();
}

/**
 * Troca o token da sessão. Só aplica se o token atual ainda for o esperado —
 * se outra requisição já rotacionou no meio do caminho, devolve `false`.
 */
export async function rotacionarToken(dados: {
  id_sessao: string;
  hash_atual: string;
  hash_novo: string;
  expira_em: Date;
}): Promise<boolean> {
  const alteradas = await db<Sessao>('sessao')
    .where({ id_sessao: dados.id_sessao, refresh_token_hash: dados.hash_atual })
    .update({
      refresh_token_hash: dados.hash_novo,
      refresh_token_hash_anterior: dados.hash_atual,
      expira_em: dados.expira_em,
    });
  return alteradas === 1;
}

export async function apagarSessao(idSessao: string): Promise<void> {
  await db<Sessao>('sessao').where({ id_sessao: idSessao }).delete();
}

export async function apagarSessaoPorHash(hash: string): Promise<void> {
  await db<Sessao>('sessao').where({ refresh_token_hash: hash }).delete();
}

export async function apagarSessoesExpiradas(idUser: string): Promise<void> {
  await db<Sessao>('sessao')
    .where({ id_user: idUser })
    .andWhere('expira_em', '<', db.fn.now())
    .delete();
}
