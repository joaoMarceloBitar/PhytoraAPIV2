import type { Knex } from 'knex';

/**
 * Etapa 5: o diagnóstico vira registro.
 *
 * `usuario.modo_anonimo` é uma configuração da conta, lida na hora de exibir:
 * ligada, os registros da pessoa aparecem para os outros só pelo município;
 * desligada, pelo ponto exato. O ponto exato é sempre guardado (o cálculo de
 * risco usa). Contas que já existiam começam anônimas, a opção que protege.
 *
 * Em `registro_doenca` entram o município (para a exibição anônima) e o que
 * ajuda a auditar o diagnóstico depois. A tabela ainda está vazia, por isso
 * as colunas novas podem nascer obrigatórias.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('usuario', (tabela) => {
    tabela.boolean('modo_anonimo').notNullable().defaultTo(true);
  });

  await knex.schema.alterTable('registro_doenca', (tabela) => {
    tabela
      .specificType('codigo_ibge', 'char(7)')
      .nullable()
      .references('codigo_ibge')
      .inTable('municipio')
      .onDelete('RESTRICT');
    // Classe exata devolvida pela CNN (inclui "saudavel", que não é doença).
    tabela.text('classe_modelo').notNullable();
    // Abaixo do limiar de confiança: visível ao dono, fora do mapa e do risco.
    tabela.boolean('inconclusivo').notNullable();
    tabela.jsonb('top_predicoes').notNullable();
    tabela.text('versao_modelo').notNullable();
    tabela.specificType('precisao_gps_m', 'double precision').nullable();
    tabela.text('origem_localizacao').notNullable();
    tabela.text('origem_foto').notNullable();
  });

  await knex.raw(`
    ALTER TABLE registro_doenca
      ADD CONSTRAINT registro_doenca_origem_localizacao_check
        CHECK (origem_localizacao IN ('gps', 'terreno')),
      ADD CONSTRAINT registro_doenca_origem_foto_check
        CHECK (origem_foto IN ('camera', 'galeria'))
  `);

  // Diagnósticos de um terreno, do mais recente para o mais antigo.
  await knex.raw(
    'CREATE INDEX registro_doenca_terreno_data_idx ON registro_doenca (id_terreno, data_registro DESC)',
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP INDEX IF EXISTS registro_doenca_terreno_data_idx');
  await knex.raw(`
    ALTER TABLE registro_doenca
      DROP CONSTRAINT IF EXISTS registro_doenca_origem_localizacao_check,
      DROP CONSTRAINT IF EXISTS registro_doenca_origem_foto_check
  `);

  await knex.schema.alterTable('registro_doenca', (tabela) => {
    tabela.dropForeign(['codigo_ibge']);
    tabela.dropColumns(
      'codigo_ibge',
      'classe_modelo',
      'inconclusivo',
      'top_predicoes',
      'versao_modelo',
      'precisao_gps_m',
      'origem_localizacao',
      'origem_foto',
    );
  });

  await knex.schema.alterTable('usuario', (tabela) => {
    tabela.dropColumn('modo_anonimo');
  });
}
