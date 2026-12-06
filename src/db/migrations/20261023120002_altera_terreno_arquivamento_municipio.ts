import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('terreno', (tabela) => {
    tabela.timestamp('arquivado_em', { useTz: true }).nullable();
    tabela
      .specificType('codigo_ibge', 'char(7)')
      .nullable()
      .references('codigo_ibge')
      .inTable('municipio')
      .onDelete('RESTRICT');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('terreno', (tabela) => {
    tabela.dropForeign(['codigo_ibge']);
    tabela.dropColumn('codigo_ibge');
    tabela.dropColumn('arquivado_em');
  });
}
