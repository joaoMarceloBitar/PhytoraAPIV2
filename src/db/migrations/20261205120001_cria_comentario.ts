import type { Knex } from 'knex';

/**
 * Comentários nas ocorrências do mapa: quem mora perto confirma, corrige ou
 * alerta. O comentário não altera o diagnóstico salvo.
 *
 * Quem comentou não é exibido: o papel ("Autor do registro" ou "Produtor") é
 * calculado na leitura, comparando `id_user` com o de quem registrou, e por
 * isso não é gravado aqui.
 *
 * `id_registro` em CASCADE: registros de doença não são apagados (o terreno é
 * arquivado e `registro_doenca` usa RESTRICT), então só uma limpeza manual do
 * banco o aciona. `id_user` em RESTRICT, como em `registro_doenca`.
 */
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

  // O mesmo limite do Zod, também no banco. char_length conta caracteres; o
  // Zod conta unidades UTF-16 (um emoji vale 2), então ele recusa antes.
  await knex.raw(`
    ALTER TABLE comentario
      ADD CONSTRAINT comentario_texto_check CHECK (char_length(texto) BETWEEN 1 AND 500)
  `);

  // A conversa de uma ocorrência em ordem cronológica e a contagem do feed.
  await knex.raw(
    'CREATE INDEX comentario_registro_data_idx ON comentario (id_registro, criado_em)',
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('comentario');
}
