import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('registro_doenca', (tabela) => {
    tabela.uuid('id_registro').primary().defaultTo(knex.raw('gen_random_uuid()'));

    // Quem capturou a foto.
    tabela
      .uuid('id_user')
      .notNullable()
      .references('id_user')
      .inTable('usuario')
      .onDelete('RESTRICT');
    tabela
      .uuid('id_terreno')
      .notNullable()
      .references('id_terreno')
      .inTable('terreno')
      .onDelete('CASCADE');
    tabela
      .uuid('id_cultura_plantada')
      .notNullable()
      .references('id_cultura_plantada')
      .inTable('cultura_plantada')
      .onDelete('CASCADE');

    // Nulo quando a inferência classifica a folha como saudável:
    // o registro continua sendo útil (evidência de ausência de doença).
    tabela
      .uuid('id_doenca')
      .nullable()
      .references('id_doenca')
      .inTable('doenca')
      .onDelete('RESTRICT');

    // Pode diferir do centro do terreno (é onde a foto foi tirada).
    tabela.specificType('localizacao', 'geometry(Point, 4326)').notNullable();
    tabela.text('foto_url').notNullable();
    tabela.specificType('confianca_inferencia', 'double precision').notNullable();
    tabela
      .timestamp('data_registro', { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());

    tabela.index('id_user');
    tabela.index('id_terreno');
  });

  await knex.raw(
    'CREATE INDEX registro_doenca_localizacao_idx ON registro_doenca USING GIST (localizacao)',
  );

  // A regra de risco filtra por "mesma doença nos últimos N dias".
  await knex.raw(
    'CREATE INDEX registro_doenca_doenca_data_idx ON registro_doenca (id_doenca, data_registro DESC)',
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('registro_doenca');
}
