import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('comentario', (tabela) => {
    tabela.uuid('id_comentario').primary().defaultTo(knex.raw('gen_random_uuid()'));
    tabela
      .uuid('id_registro')
      .notNullable()
      .references('id_registro')
      .inTable('registro_doenca')
      .onDelete('CASCADE');
    tabela
      .uuid('id_user')
      .notNullable()
      .references('id_user')
      .inTable('usuario')
      .onDelete('RESTRICT');
    tabela.text('texto').notNullable();
    tabela.timestamp('criado_em', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });

  await knex.raw(`
    ALTER TABLE comentario
      ADD CONSTRAINT comentario_texto_check CHECK (char_length(texto) BETWEEN 1 AND 500)
  `);

  await knex.raw(
    'CREATE INDEX comentario_registro_data_idx ON comentario (id_registro, criado_em)',
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('comentario');
}
