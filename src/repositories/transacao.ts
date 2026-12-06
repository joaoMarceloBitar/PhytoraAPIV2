import type { Knex } from 'knex';

import { db } from '../db/knex';

export function emTransacao<T>(executar: (trx: Knex.Transaction) => Promise<T>): Promise<T> {
  return db.transaction(executar);
}
