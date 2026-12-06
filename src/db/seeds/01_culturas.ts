import type { Knex } from 'knex';

const CULTURAS = ['soja', 'arroz', 'milho', 'trigo', 'fumo'];

export async function seed(knex: Knex): Promise<void> {
  await knex('cultura')
    .insert(CULTURAS.map((nome) => ({ nome })))
    .onConflict('nome')
    .ignore();
}
