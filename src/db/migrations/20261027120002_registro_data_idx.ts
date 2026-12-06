import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(
    'CREATE INDEX registro_doenca_data_idx ON registro_doenca (data_registro DESC) WHERE NOT inconclusivo',
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP INDEX IF EXISTS registro_doenca_data_idx');
}
