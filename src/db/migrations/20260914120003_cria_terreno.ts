import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('terreno', (tabela) => {
    tabela.uuid('id_terreno').primary().defaultTo(knex.raw('gen_random_uuid()'));
    tabela.text('nome').notNullable();
    tabela.specificType('localizacao', 'geometry(Point, 4326)').notNullable();
    tabela.decimal('area_hectares', 10, 2);
    tabela
      .timestamp('criado_em', { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
  });

  // Índice espacial: sem ele, ST_DWithin varre a tabela inteira.
  await knex.raw('CREATE INDEX terreno_localizacao_idx ON terreno USING GIST (localizacao)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('terreno');
}
