import type { Knex } from 'knex';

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
    tabela.text('classe_modelo').notNullable();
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
