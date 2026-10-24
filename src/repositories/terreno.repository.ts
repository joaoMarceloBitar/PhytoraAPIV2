import type { Knex } from 'knex';

import { db } from '../db/knex';
import type { TerrenoLinha } from '../types/terreno.types';

interface TerrenoBruto {
  id_terreno: string;
  nome: string;
  area_hectares: string | null;
  latitude: number;
  longitude: number;
  criado_em: Date;
  codigo_ibge: string | null;
  municipio_nome: string | null;
  municipio_uf: string | null;
}

/** Dados gravados de um terreno, já com o município resolvido. */
export interface DadosTerreno {
  nome: string;
  area_hectares: number | null;
  latitude: number;
  longitude: number;
  codigo_ibge: string | null;
}

function paraLinha(bruto: TerrenoBruto): TerrenoLinha {
  return {
    id_terreno: bruto.id_terreno,
    nome: bruto.nome,
    // `decimal` chega como texto do driver, para não perder precisão.
    area_hectares: bruto.area_hectares === null ? null : Number(bruto.area_hectares),
    latitude: bruto.latitude,
    longitude: bruto.longitude,
    criado_em: bruto.criado_em,
    municipio:
      bruto.codigo_ibge === null
        ? null
        : { codigo_ibge: bruto.codigo_ibge, nome: bruto.municipio_nome!, uf: bruto.municipio_uf! },
  };
}

function ponto(conexao: Knex, dados: { latitude: number; longitude: number }): Knex.Raw {
  // Atenção à ordem: ST_MakePoint recebe (longitude, latitude).
  return conexao.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)', [dados.longitude, dados.latitude]);
}

/** Terrenos ativos (não arquivados) dos quais o usuário participa. */
function terrenosAtivosDoUsuario(conexao: Knex, idUser: string): Knex.QueryBuilder {
  return conexao('terreno as t')
    .join('terreno_usuario as tu', 'tu.id_terreno', 't.id_terreno')
    .leftJoin('municipio as m', 'm.codigo_ibge', 't.codigo_ibge')
    .where('tu.id_user', idUser)
    .whereNull('t.arquivado_em')
    .select(
      't.id_terreno',
      't.nome',
      't.area_hectares',
      conexao.raw('ST_Y(t.localizacao) AS latitude'),
      conexao.raw('ST_X(t.localizacao) AS longitude'),
      't.criado_em',
      't.codigo_ibge',
      'm.nome as municipio_nome',
      'm.uf as municipio_uf',
    );
}

export async function listarTerrenosAtivosDoUsuario(idUser: string): Promise<TerrenoLinha[]> {
  const linhas: TerrenoBruto[] = await terrenosAtivosDoUsuario(db, idUser);
  return linhas.map(paraLinha);
}

export async function buscarTerrenoAtivoDoUsuario(
  idTerreno: string,
  idUser: string,
  conexao: Knex = db,
): Promise<TerrenoLinha | undefined> {
  const bruto: TerrenoBruto | undefined = await terrenosAtivosDoUsuario(conexao, idUser)
    .where('t.id_terreno', idTerreno)
    .first();
  return bruto && paraLinha(bruto);
}

/**
 * Serializa as escritas de terrenos de um mesmo usuário até o fim da transação.
 * Sem isso, dois cadastros simultâneos com o mesmo nome passariam juntos pela
 * checagem de nome repetido (o nome fica em `terreno` e o dono em
 * `terreno_usuario`, então não dá para ter um índice único que cubra os dois).
 */
export async function travarTerrenosDoUsuario(idUser: string, trx: Knex.Transaction): Promise<void> {
  await trx.raw('SELECT pg_advisory_xact_lock(hashtext(?))', [`terrenos:${idUser}`]);
}

/** Nome comparado sem diferenciar maiúsculas, só entre os terrenos ativos. */
export async function existeTerrenoAtivoComNome(
  idUser: string,
  nome: string,
  conexao: Knex,
  exceto?: string,
): Promise<boolean> {
  const consulta = terrenosAtivosDoUsuario(conexao, idUser).whereRaw('lower(t.nome) = lower(?)', [
    nome,
  ]);
  if (exceto) consulta.whereNot('t.id_terreno', exceto);
  return (await consulta.first()) !== undefined;
}

/** Cria o terreno e o usuário como proprietário dele. Devolve o id. */
export async function criarTerreno(
  dados: DadosTerreno,
  idUser: string,
  trx: Knex.Transaction,
): Promise<string> {
  const [criado] = await trx('terreno')
    .insert({
      nome: dados.nome,
      area_hectares: dados.area_hectares,
      localizacao: ponto(trx, dados),
      codigo_ibge: dados.codigo_ibge,
    })
    .returning<{ id_terreno: string }[]>('id_terreno');

  const idTerreno = criado!.id_terreno;
  await trx('terreno_usuario').insert({
    id_terreno: idTerreno,
    id_user: idUser,
    papel: 'proprietario',
  });

  return idTerreno;
}

export async function atualizarTerreno(
  idTerreno: string,
  dados: DadosTerreno,
  trx: Knex.Transaction,
): Promise<void> {
  await trx('terreno')
    .where({ id_terreno: idTerreno })
    .update({
      nome: dados.nome,
      area_hectares: dados.area_hectares,
      localizacao: ponto(trx, dados),
      codigo_ibge: dados.codigo_ibge,
    });
}

export async function arquivarTerreno(idTerreno: string, trx: Knex.Transaction): Promise<void> {
  await trx('terreno').where({ id_terreno: idTerreno }).update({ arquivado_em: trx.fn.now() });
}
