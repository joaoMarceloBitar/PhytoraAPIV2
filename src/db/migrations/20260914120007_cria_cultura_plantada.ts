import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('cultura_plantada', (tabela) => {
    tabela
      .uuid('id_cultura_plantada')
      .primary()
      .defaultTo(knex.raw('gen_random_uuid()'));
    tabela
      .uuid('id_terreno')
      .notNullable()
      .references('id_terreno')
      .inTable('terreno')
      .onDelete('CASCADE');
    tabela
      .uuid('id_cultura')
      .notNullable()
      .references('id_cultura')
      .inTable('cultura')
      .onDelete('RESTRICT');
    tabela.date('data_plantio');
    tabela.text('safra');
    tabela.boolean('ativa').notNullable().defaultTo(true);

    tabela.index(['id_terreno', 'ativa']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('cultura_plantada');
}
