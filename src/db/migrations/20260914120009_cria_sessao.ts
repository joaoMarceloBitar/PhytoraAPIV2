import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('sessao', (tabela) => {
    tabela.uuid('id_sessao').primary().defaultTo(knex.raw('gen_random_uuid()'));
    tabela
      .uuid('id_user')
      .notNullable()
      .references('id_user')
      .inTable('usuario')
      .onDelete('CASCADE');

    tabela.text('refresh_token_hash').notNullable().unique();
    tabela.text('refresh_token_hash_anterior').unique();
    tabela.text('device_id').notNullable();
    tabela
      .timestamp('criado_em', { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
    tabela.timestamp('expira_em', { useTz: true }).notNullable();

    tabela.unique(['id_user', 'device_id']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('sessao');
}
