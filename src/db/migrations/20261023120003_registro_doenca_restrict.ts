import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('registro_doenca', (tabela) => {
    tabela.dropForeign(['id_terreno']);
    tabela.dropForeign(['id_cultura_plantada']);

    tabela.foreign('id_terreno').references('id_terreno').inTable('terreno').onDelete('RESTRICT');
    tabela
      .foreign('id_cultura_plantada')
      .references('id_cultura_plantada')
      .inTable('cultura_plantada')
      .onDelete('RESTRICT');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('registro_doenca', (tabela) => {
    tabela.dropForeign(['id_terreno']);
    tabela.dropForeign(['id_cultura_plantada']);

    tabela.foreign('id_terreno').references('id_terreno').inTable('terreno').onDelete('CASCADE');
    tabela
      .foreign('id_cultura_plantada')
      .references('id_cultura_plantada')
      .inTable('cultura_plantada')
      .onDelete('CASCADE');
  });
}
