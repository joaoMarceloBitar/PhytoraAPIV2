import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('notificacao', (tabela) => {
    tabela
      .uuid('id_notificacao')
      .primary()
      .defaultTo(knex.raw('gen_random_uuid()'));

    // Destinatário: dono de um terreno próximo ao registro que disparou o alerta.
    tabela
      .uuid('id_user')
      .notNullable()
      .references('id_user')
      .inTable('usuario')
      .onDelete('CASCADE');
    tabela
      .uuid('id_registro_doenca')
      .notNullable()
      .references('id_registro')
      .inTable('registro_doenca')
      .onDelete('CASCADE');
    tabela
      .uuid('id_terreno')
      .notNullable()
      .references('id_terreno')
      .inTable('terreno')
      .onDelete('CASCADE');

    tabela.decimal('distancia_km', 8, 3).notNullable();
    tabela.text('nivel_risco').notNullable();
    tabela.boolean('lida').notNullable().defaultTo(false);
    tabela
      .timestamp('criado_em', { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());

    tabela.index(['id_user', 'lida']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('notificacao');
}
