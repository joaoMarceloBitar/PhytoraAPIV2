import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('doenca', (tabela) => {
    tabela.uuid('id_doenca').primary().defaultTo(knex.raw('gen_random_uuid()'));
    tabela
      .uuid('id_cultura')
      .notNullable()
      .references('id_cultura')
      .inTable('cultura')
      .onDelete('CASCADE');

    tabela.text('nome').notNullable();

    tabela.text('chave_modelo').notNullable();

    tabela.unique(['id_cultura', 'chave_modelo']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('doenca');
}
