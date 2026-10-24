import type { Knex } from 'knex';

import { db } from '../db/knex';
import type { NovoRegistro, RegistroLinha } from '../types/registro.types';

interface RegistroBruto extends Omit<RegistroLinha, 'municipio'> {
  codigo_ibge: string | null;
  municipio_nome: string | null;
  municipio_uf: string | null;
}

function paraLinha(bruto: RegistroBruto): RegistroLinha {
  const { codigo_ibge, municipio_nome, municipio_uf, ...resto } = bruto;
  return {
    ...resto,
    municipio:
      codigo_ibge === null ? null : { codigo_ibge, nome: municipio_nome!, uf: municipio_uf! },
  };
}

function registrosCompletos(conexao: Knex): Knex.QueryBuilder {
  return conexao('registro_doenca as r')
    .join('cultura_plantada as cp', 'cp.id_cultura_plantada', 'r.id_cultura_plantada')
    .join('cultura as c', 'c.id_cultura', 'cp.id_cultura')
    .leftJoin('doenca as d', 'd.id_doenca', 'r.id_doenca')
    .leftJoin('municipio as m', 'm.codigo_ibge', 'r.codigo_ibge')
    .select(
      'r.id_registro',
      'r.id_user',
      'r.id_terreno',
      'r.id_cultura_plantada',
      'cp.id_cultura',
      'c.nome as cultura_nome',
      'r.id_doenca',
      'd.nome as doenca_nome',
      'r.classe_modelo',
      'r.confianca_inferencia',
      'r.inconclusivo',
      'r.top_predicoes',
      'r.versao_modelo',
      'r.foto_url',
      conexao.raw('ST_Y(r.localizacao) AS latitude'),
      conexao.raw('ST_X(r.localizacao) AS longitude'),
      'r.precisao_gps_m',
      'r.origem_localizacao',
      'r.origem_foto',
      'r.codigo_ibge',
      'm.nome as municipio_nome',
      'm.uf as municipio_uf',
      'r.data_registro',
    );
}

export async function criarRegistro(dados: NovoRegistro): Promise<string> {
  const { latitude, longitude, top_predicoes, ...resto } = dados;
  const [criado] = await db('registro_doenca')
    .insert({
      ...resto,
      // Sem stringify, o driver mandaria o array como array do Postgres, não jsonb.
      top_predicoes: JSON.stringify(top_predicoes),
      // Atenção à ordem: ST_MakePoint recebe (longitude, latitude).
      localizacao: db.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)', [longitude, latitude]),
    })
    .returning<{ id_registro: string }[]>('id_registro');
  return criado!.id_registro;
}

/** Registro feito pelo usuário. Por enquanto só quem registrou pode ver. */
export async function buscarRegistroDoAutor(
  idRegistro: string,
  idUser: string,
): Promise<RegistroLinha | undefined> {
  const bruto: RegistroBruto | undefined = await registrosCompletos(db)
    .where({ 'r.id_registro': idRegistro, 'r.id_user': idUser })
    .first();
  return bruto && paraLinha(bruto);
}

/** Registros do terreno, do mais recente para o mais antigo. */
export async function listarRegistrosDoTerreno(
  idTerreno: string,
  limite: number,
): Promise<RegistroLinha[]> {
  const linhas: RegistroBruto[] = await registrosCompletos(db)
    .where('r.id_terreno', idTerreno)
    .orderBy('r.data_registro', 'desc')
    .limit(limite);
  return linhas.map(paraLinha);
}
