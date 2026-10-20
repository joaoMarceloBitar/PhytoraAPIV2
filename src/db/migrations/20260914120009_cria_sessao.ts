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

    // Só o hash (SHA-256) do refresh token é guardado — o token em si vive no
    // dispositivo. Determinístico de propósito, para a sessão ser buscada por índice.
    tabela.text('refresh_token_hash').notNullable().unique();
    // Hash do token substituído na última rotação. Se ele reaparecer, alguém
    // está usando um token velho (provável roubo) e a sessão é derrubada.
    tabela.text('refresh_token_hash_anterior').unique();
    tabela.text('device_id').notNullable();
    tabela
      .timestamp('criado_em', { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
    tabela.timestamp('expira_em', { useTz: true }).notNullable();

    // Uma sessão por dispositivo: login no mesmo aparelho substitui a anterior.
    tabela.unique(['id_user', 'device_id']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('sessao');
}
