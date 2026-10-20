import type { Knex } from 'knex';

/**
 * Catálogo de estações meteorológicas do INMET.
 *
 * A API do INMET fornece dados por estação, não por coordenada — então para
 * cruzar um registro georreferenciado com o clima é preciso primeiro achar a
 * estação mais próxima (ST_Distance sobre esta tabela).
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('estacao_inmet', (tabela) => {
    // Código do INMET (ex: "A801") — é estável, serve de chave natural.
    tabela.text('codigo').primary();
    tabela.text('nome').notNullable();
    tabela.specificType('uf', 'char(2)').notNullable();
    tabela.specificType('localizacao', 'geometry(Point, 4326)').notNullable();
    tabela.specificType('altitude', 'double precision');

    // "Operante", "Pane", etc. Nem toda estação está coletando dados,
    // então o lookup da estação mais próxima precisa levar isso em conta.
    tabela.text('situacao');
    tabela.text('tipo');

    tabela.timestamp('data_inicio_operacao', { useTz: true });
    tabela.timestamp('data_fim_operacao', { useTz: true });
    tabela
      .timestamp('atualizado_em', { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());

    tabela.index('uf');
  });

  await knex.raw(
    'CREATE INDEX estacao_inmet_localizacao_idx ON estacao_inmet USING GIST (localizacao)',
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('estacao_inmet');
}
