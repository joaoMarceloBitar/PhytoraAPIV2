import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw('CREATE EXTENSION IF NOT EXISTS postgis');
}

/**
 * Sem rollback de propósito.
 *
 * A extensão é infraestrutura do banco, não schema da aplicação: a própria
 * imagem postgis/postgis cria objetos (schemas `tiger` e `topology`) que
 * dependem dela, então o DROP falha — e forçar com CASCADE destruiria coisas
 * que esta migration nunca criou.
 *
 * Para zerar o banco de verdade, use `npm run db:reset` (recria o volume).
 */
export async function down(): Promise<void> {
  // no-op
}
