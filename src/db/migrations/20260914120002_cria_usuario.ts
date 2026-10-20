import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('usuario', (tabela) => {
    tabela.uuid('id_user').primary().defaultTo(knex.raw('gen_random_uuid()'));
    tabela.text('nome').notNullable();
    tabela.text('email').notNullable().unique();
    tabela.text('senha_hash').notNullable();
    tabela
      .timestamp('criado_em', { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('usuario');
}
