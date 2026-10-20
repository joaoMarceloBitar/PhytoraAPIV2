import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('terreno_usuario', (tabela) => {
    tabela
      .uuid('id_terreno')
      .notNullable()
      .references('id_terreno')
      .inTable('terreno')
      .onDelete('CASCADE');
    tabela
      .uuid('id_user')
      .notNullable()
      .references('id_user')
      .inTable('usuario')
      .onDelete('CASCADE');
    tabela.text('papel').notNullable().defaultTo('proprietario');

    tabela.primary(['id_terreno', 'id_user']);
    tabela.index('id_user');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('terreno_usuario');
}
