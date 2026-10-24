import type { Knex } from 'knex';

import { db } from '../db/knex';

/**
 * Abre uma transação para os services, que não importam a conexão direto.
 * Se a função lançar, tudo é desfeito.
 */
export function emTransacao<T>(executar: (trx: Knex.Transaction) => Promise<T>): Promise<T> {
  return db.transaction(executar);
}
