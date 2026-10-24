import type { Knex } from 'knex';

import { db } from '../db/knex';
import type { CulturaPlantadaLinha } from '../types/terreno.types';

function comNomeDaCultura(conexao: Knex): Knex.QueryBuilder {
  return conexao('cultura_plantada as cp')
    .join('cultura as c', 'c.id_cultura', 'cp.id_cultura')
    .select(
      'cp.id_cultura_plantada',
      'cp.id_terreno',
      'cp.id_cultura',
      'c.nome as cultura_nome',
      'cp.data_plantio',
      'cp.safra',
      'cp.encerrada_em',
    );
}

/**
 * Culturas dos terrenos informados. Ativas primeiro (por nome da cultura);
 * encerradas da mais recente para a mais antiga.
 */
export async function listarCulturasDosTerrenos(
  idsTerreno: string[],
  opcoes: { apenasAtivas: boolean },
): Promise<CulturaPlantadaLinha[]> {
  if (idsTerreno.length === 0) return [];

  const consulta = comNomeDaCultura(db)
    .whereIn('cp.id_terreno', idsTerreno)
    .orderByRaw('cp.encerrada_em IS NOT NULL, cp.encerrada_em DESC, c.nome');
  if (opcoes.apenasAtivas) consulta.whereNull('cp.encerrada_em');

  return consulta;
}

/**
 * Cultura plantada de um terreno ativo do usuário. `undefined` se não existir,
 * se o terreno for de outra pessoa ou estiver arquivado — tudo vira 404.
 */
export async function buscarCulturaPlantadaDoUsuario(
  idCulturaPlantada: string,
  idUser: string,
): Promise<CulturaPlantadaLinha | undefined> {
  return comNomeDaCultura(db)
    .join('terreno as t', 't.id_terreno', 'cp.id_terreno')
    .join('terreno_usuario as tu', 'tu.id_terreno', 't.id_terreno')
    .where({ 'cp.id_cultura_plantada': idCulturaPlantada, 'tu.id_user': idUser })
    .whereNull('t.arquivado_em')
    .first();
}

export async function buscarCulturaPlantadaPorId(
  idCulturaPlantada: string,
): Promise<CulturaPlantadaLinha | undefined> {
  return comNomeDaCultura(db).where('cp.id_cultura_plantada', idCulturaPlantada).first();
}

export async function existeCulturaAtivaNoTerreno(
  idTerreno: string,
  idCultura: string,
): Promise<boolean> {
  const linha = await db('cultura_plantada')
    .where({ id_terreno: idTerreno, id_cultura: idCultura })
    .whereNull('encerrada_em')
    .first();
  return linha !== undefined;
}

export async function criarCulturaPlantada(dados: {
  id_terreno: string;
  id_cultura: string;
  data_plantio: string;
  safra: string;
}): Promise<string> {
  const [criada] = await db('cultura_plantada')
    .insert(dados)
    .returning<{ id_cultura_plantada: string }[]>('id_cultura_plantada');
  return criada!.id_cultura_plantada;
}

export async function atualizarCulturaPlantada(
  idCulturaPlantada: string,
  dados: { data_plantio: string; safra: string },
): Promise<void> {
  await db('cultura_plantada').where({ id_cultura_plantada: idCulturaPlantada }).update(dados);
}

/**
 * Encerra a cultura se ela ainda estiver ativa. Devolve `false` se já estava
 * encerrada (inclusive por outra requisição no meio do caminho).
 */
export async function encerrarCulturaPlantada(
  idCulturaPlantada: string,
  encerradaEm: string,
): Promise<boolean> {
  const alteradas = await db('cultura_plantada')
    .where({ id_cultura_plantada: idCulturaPlantada })
    .whereNull('encerrada_em')
    .update({ encerrada_em: encerradaEm });
  return alteradas === 1;
}

/** Usado ao arquivar o terreno: encerra todas as culturas ativas dele. */
export async function encerrarCulturasAtivasDoTerreno(
  idTerreno: string,
  encerradaEm: string,
  trx: Knex.Transaction,
): Promise<void> {
  await trx('cultura_plantada')
    .where({ id_terreno: idTerreno })
    .whereNull('encerrada_em')
    .update({ encerrada_em: encerradaEm });
}
