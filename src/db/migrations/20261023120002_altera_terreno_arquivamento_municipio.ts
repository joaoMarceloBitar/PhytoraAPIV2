import type { Knex } from 'knex';

/**
 * Excluir um terreno passa a ser arquivar: os registros de doença feitos nele
 * são dados públicos do mapa e do cálculo de risco, e não podem sumir junto.
 *
 * O município é calculado pela API a partir da localização (nunca enviado pelo
 * app). Fica nulo quando o ponto está a mais de 5 km de qualquer município.
 */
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
