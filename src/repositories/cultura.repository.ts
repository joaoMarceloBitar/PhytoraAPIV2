import { db } from '../db/knex';
import type { Cultura } from '../types/terreno.types';

export async function listarCulturas(): Promise<Cultura[]> {
  return db<Cultura>('cultura').select('id_cultura', 'nome').orderBy('nome');
}

export async function buscarCulturaPorId(idCultura: string): Promise<Cultura | undefined> {
  return db<Cultura>('cultura').select('id_cultura', 'nome').where({ id_cultura: idCultura }).first();
}
