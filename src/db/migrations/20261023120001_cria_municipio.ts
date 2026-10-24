import type { Knex } from 'knex';

/**
 * Municípios do IBGE com o contorno, para descobrir o município de um terreno
 * a partir do ponto (ST_Covers). O código IBGE é a chave usada pelas bases de
 * clima e agricultura, por isso ele é a chave primária.
 */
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
