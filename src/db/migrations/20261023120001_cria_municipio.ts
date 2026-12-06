import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('municipio', (tabela) => {
    tabela.specificType('codigo_ibge', 'char(7)').primary();
    tabela.text('nome').notNullable();
    tabela.specificType('uf', 'char(2)').notNullable();
    tabela.specificType('geometria', 'geometry(MultiPolygon, 4326)').notNullable();
  });

  await knex.raw('CREATE INDEX municipio_geometria_idx ON municipio USING GIST (geometria)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('municipio');
}
