import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('estacao_inmet', (tabela) => {
    tabela.text('codigo').primary();
    tabela.text('nome').notNullable();
    tabela.specificType('uf', 'char(2)').notNullable();
    tabela.specificType('localizacao', 'geometry(Point, 4326)').notNullable();
    tabela.specificType('altitude', 'double precision');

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
