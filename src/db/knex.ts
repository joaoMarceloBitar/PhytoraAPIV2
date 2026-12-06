import knexFactory, { type Knex } from 'knex';
import { types } from 'pg';

import knexConfig from './knexfile';

types.setTypeParser(1082, (valor) => valor);

export const db: Knex = knexFactory(knexConfig);

export async function fecharConexao(): Promise<void> {
  await db.destroy();
}
