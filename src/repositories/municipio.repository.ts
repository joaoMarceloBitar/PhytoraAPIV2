import type { Knex } from 'knex';

import { db } from '../db/knex';
import type { MunicipioResumo } from '../types/terreno.types';

const DISTANCIA_MAXIMA_METROS = 5_000;

const CANDIDATOS = 5;

export async function buscarMunicipioDoPonto(
  latitude: number,
  longitude: number,
  conexao: Knex = db,
): Promise<MunicipioResumo | null> {
  const ponto = conexao.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)', [longitude, latitude]);

  const contem = await conexao('municipio')
    .select('codigo_ibge', 'nome', 'uf')
    .whereRaw('ST_Covers(geometria, ?)', [ponto])
    .first<MunicipioResumo | undefined>();
  if (contem) return contem;

  const resultado = await conexao.raw<{ rows: (MunicipioResumo & { distancia: number })[] }>(
    `
    SELECT codigo_ibge, nome, uf,
           ST_Distance(geometria::geography, :ponto::geography) AS distancia
      FROM (SELECT * FROM municipio ORDER BY geometria <-> :ponto LIMIT :candidatos) AS vizinhos
     ORDER BY distancia
     LIMIT 1
    `,
    { ponto, candidatos: CANDIDATOS },
  );

  const maisProximo = resultado.rows[0];
  if (!maisProximo || maisProximo.distancia > DISTANCIA_MAXIMA_METROS) return null;

  return { codigo_ibge: maisProximo.codigo_ibge, nome: maisProximo.nome, uf: maisProximo.uf };
}
