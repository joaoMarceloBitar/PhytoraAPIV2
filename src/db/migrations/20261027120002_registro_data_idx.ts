import type { Knex } from 'knex';

/**
 * Etapa 6: o feed do mapa filtra por período ("últimos N dias") e nunca lê
 * registros inconclusivos. Índice parcial só com o que o feed pode devolver.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.raw(
    'CREATE INDEX registro_doenca_data_idx ON registro_doenca (data_registro DESC) WHERE NOT inconclusivo',
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP INDEX IF EXISTS registro_doenca_data_idx');
}
