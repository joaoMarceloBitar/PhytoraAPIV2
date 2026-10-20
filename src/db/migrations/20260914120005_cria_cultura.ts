import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('cultura', (tabela) => {
    tabela.uuid('id_cultura').primary().defaultTo(knex.raw('gen_random_uuid()'));
    tabela.text('nome').notNullable().unique();
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('cultura');
}
