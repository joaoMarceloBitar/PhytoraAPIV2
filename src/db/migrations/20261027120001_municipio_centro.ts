import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw('ALTER TABLE municipio ADD COLUMN centro geometry(Point, 4326)');
  await knex.raw('UPDATE municipio SET centro = ST_PointOnSurface(geometria)');
  await knex.raw('ALTER TABLE municipio ALTER COLUMN centro SET NOT NULL');

  await knex.raw('CREATE INDEX municipio_centro_idx ON municipio USING GIST (centro)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP INDEX IF EXISTS municipio_centro_idx');
  await knex.raw('ALTER TABLE municipio DROP COLUMN IF EXISTS centro');
}
