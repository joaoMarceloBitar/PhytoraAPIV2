import type { Knex } from 'knex';

import { db } from '../db/knex';
import type { MunicipioResumo } from '../types/terreno.types';

// Ponto fora de qualquer contorno (litoral, fresta entre municípios vizinhos
// na malha simplificada): aceita o município mais próximo até esta distância.
const DISTANCIA_MAXIMA_METROS = 5_000;

// Quantos vizinhos mais próximos pelo índice conferir com a distância real.
const CANDIDATOS = 5;

/**
 * Município que contém o ponto ou, se nenhum contém, o mais próximo até 5 km.
 * Nulo além disso (ex: terreno fora do Brasil).
 */
export async function buscarMunicipioDoPonto(
  latitude: number,
  longitude: number,
  conexao: Knex = db,
): Promise<MunicipioResumo | null> {
  // Atenção à ordem: ST_MakePoint recebe (longitude, latitude).
  const ponto = conexao.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)', [longitude, latitude]);

  const contem = await conexao('municipio')
    .select('codigo_ibge', 'nome', 'uf')
    .whereRaw('ST_Covers(geometria, ?)', [ponto])
    .first<MunicipioResumo | undefined>();
  if (contem) return contem;

  // `<->` usa o índice GIST, mas mede em graus; o desempate final é em metros
  // (geography) entre os poucos candidatos.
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
