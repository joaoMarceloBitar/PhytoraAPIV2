import type { Knex } from 'knex';

/**
 * Etapa 6: o ponto onde um município aparece no mapa. Registros de contas em
 * modo anônimo são exibidos (e filtrados por área) por este ponto, nunca pelo
 * ponto exato.
 *
 * ST_PointOnSurface, e não ST_Centroid: o centroide de um município em forma
 * de "C" pode cair fora dele (até dentro do vizinho); o ponto na superfície
 * fica sempre dentro do contorno.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.raw('ALTER TABLE municipio ADD COLUMN centro geometry(Point, 4326)');
  await knex.raw('UPDATE municipio SET centro = ST_PointOnSurface(geometria)');
  await knex.raw('ALTER TABLE municipio ALTER COLUMN centro SET NOT NULL');

  // O resumo por município filtra a área pelo centro.
  await knex.raw('CREATE INDEX municipio_centro_idx ON municipio USING GIST (centro)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP INDEX IF EXISTS municipio_centro_idx');
  await knex.raw('ALTER TABLE municipio DROP COLUMN IF EXISTS centro');
}
