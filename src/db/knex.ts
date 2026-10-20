import knexFactory, { type Knex } from 'knex';

import knexConfig from './knexfile';

/**
 * Instância única de conexão usada pela camada `repositories/`.
 * Nenhuma outra camada deve importar este módulo diretamente.
 */
export const db: Knex = knexFactory(knexConfig);

export async function fecharConexao(): Promise<void> {
  await db.destroy();
}
