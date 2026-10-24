import knexFactory, { type Knex } from 'knex';
import { types } from 'pg';

import knexConfig from './knexfile';

// Colunas `date` (OID 1082) chegam como texto `AAAA-MM-DD`. Por padrão o
// driver as converte em Date à meia-noite do fuso do servidor, e a data muda
// de dia ao virar JSON em UTC (plantio em 01/10 vira "2026-09-30T03:00Z").
types.setTypeParser(1082, (valor) => valor);

/**
 * Instância única de conexão usada pela camada `repositories/`.
 * Nenhuma outra camada deve importar este módulo diretamente.
 */
export const db: Knex = knexFactory(knexConfig);

export async function fecharConexao(): Promise<void> {
  await db.destroy();
}
