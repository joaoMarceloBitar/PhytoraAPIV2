import type { Knex } from 'knex';

const CULTURAS = ['soja', 'arroz', 'milho', 'trigo', 'fumo'];

export async function seed(knex: Knex): Promise<void> {
  // Idempotente de propósito: rodar o seed de novo não apaga catálogo
  // já referenciado por cultura_plantada / doenca.
  await knex('cultura')
    .insert(CULTURAS.map((nome) => ({ nome })))
    .onConflict('nome')
    .ignore();
}
