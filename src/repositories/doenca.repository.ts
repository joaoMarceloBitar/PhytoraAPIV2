import { db } from '../db/knex';

/** Doença da cultura cuja `chave_modelo` é a classe devolvida pela CNN. */
export async function buscarDoencaPorClasse(
  idCultura: string,
  chaveModelo: string,
): Promise<{ id_doenca: string; nome: string } | undefined> {
  return db('doenca')
    .select('id_doenca', 'nome')
    .where({ id_cultura: idCultura, chave_modelo: chaveModelo })
    .first();
}
