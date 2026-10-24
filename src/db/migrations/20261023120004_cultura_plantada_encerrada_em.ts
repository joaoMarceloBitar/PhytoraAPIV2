import type { Knex } from 'knex';

/**
 * `encerrada_em` substitui `ativa`: a cultura está ativa enquanto não tem data
 * de encerramento. Uma coluna só não deixa os dois valores se contradizerem, e
 * ainda guarda quando a safra terminou.
 *
 * Data de plantio e safra passam a ser obrigatórias (a tabela ainda está vazia
 * nesta etapa).
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('cultura_plantada', (tabela) => {
    tabela.date('encerrada_em').nullable();
  });

  await knex('cultura_plantada').where({ ativa: false }).update({ encerrada_em: knex.fn.now() });

  await knex.schema.alterTable('cultura_plantada', (tabela) => {
    tabela.dropIndex(['id_terreno', 'ativa']);
    tabela.dropColumn('ativa');
    tabela.date('data_plantio').notNullable().alter();
    tabela.text('safra').notNullable().alter();
  });

  // A mesma cultura não pode estar ativa duas vezes no mesmo terreno.
  // Também serve de índice para "culturas ativas do terreno".
  await knex.raw(`
    CREATE UNIQUE INDEX cultura_plantada_ativa_unica
      ON cultura_plantada (id_terreno, id_cultura)
      WHERE encerrada_em IS NULL
  `);
  await knex.raw('CREATE INDEX cultura_plantada_id_terreno_idx ON cultura_plantada (id_terreno)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP INDEX IF EXISTS cultura_plantada_id_terreno_idx');
  await knex.raw('DROP INDEX IF EXISTS cultura_plantada_ativa_unica');

  await knex.schema.alterTable('cultura_plantada', (tabela) => {
    tabela.boolean('ativa').notNullable().defaultTo(true);
    tabela.date('data_plantio').nullable().alter();
    tabela.text('safra').nullable().alter();
  });

  await knex('cultura_plantada').whereNotNull('encerrada_em').update({ ativa: false });

  await knex.schema.alterTable('cultura_plantada', (tabela) => {
    tabela.dropColumn('encerrada_em');
    tabela.index(['id_terreno', 'ativa']);
  });
}
