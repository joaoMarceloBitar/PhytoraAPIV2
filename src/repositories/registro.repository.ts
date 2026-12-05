import type { Knex } from 'knex';

import { db } from '../db/knex';
import type {
  FiltroFeed,
  NovoRegistro,
  RegistroLinha,
  RegistroPublicoLinha,
  ResumoMunicipioLinha,
} from '../types/registro.types';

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

/**
 * Registros do usuário nos últimos `dias`, do mais recente para o mais
 * antigo. Inclui os de terrenos arquivados: o histórico continua dele.
 */
export async function listarRegistrosDoUsuario(
  idUser: string,
  dias: number,
  limite: number,
): Promise<RegistroLinha[]> {
  const linhas: RegistroBruto[] = await registrosCompletos(db)
    .where('r.id_user', idUser)
    .andWhere('r.data_registro', '>=', db.raw('now() - make_interval(days => ?)', [dias]))
    .orderBy('r.data_registro', 'desc')
    .limit(limite);
  return linhas.map(paraLinha);
}

// --- Feed público do mapa ----------------------------------------------------

/**
 * Registros que podem aparecer no mapa, com a posição EXIBIDA já resolvida:
 * o ponto exato para contas não anônimas, o centro do município para as
 * anônimas. Todo filtro de área usa a posição exibida, nunca o ponto exato:
 * filtrar pelo ponto exato deixaria triangular a lavoura de uma conta anônima
 * estreitando a área até o registro aparecer e sumir.
 *
 * Anônimo sem município (ponto a mais de 5 km de qualquer município) fica com
 * a posição nula e nunca sai. Inconclusivos nunca saem.
 */
const REGISTROS_PUBLICOS = `
  WITH publicos AS (
    SELECT r.id_registro,
           r.data_registro,
           r.confianca_inferencia,
           r.foto_url,
           r.codigo_ibge,
           c.nome         AS cultura_nome,
           d.chave_modelo AS doenca_chave,
           d.nome         AS doenca_nome,
           m.nome         AS municipio_nome,
           m.uf           AS municipio_uf,
           u.modo_anonimo,
           CASE WHEN u.modo_anonimo THEN m.centro ELSE r.localizacao END AS exibida
      FROM registro_doenca r
      JOIN usuario u           ON u.id_user = r.id_user
      JOIN cultura_plantada cp ON cp.id_cultura_plantada = r.id_cultura_plantada
      JOIN cultura c           ON c.id_cultura = cp.id_cultura
      LEFT JOIN doenca d       ON d.id_doenca = r.id_doenca
      LEFT JOIN municipio m    ON m.codigo_ibge = r.codigo_ibge
     WHERE NOT r.inconclusivo
       AND r.data_registro >= now() - make_interval(days => :dias)
       AND (:saudaveis OR r.id_doenca IS NOT NULL)
       AND (CAST(:doenca AS text) IS NULL OR d.chave_modelo = :doenca)
  )`;

function parametrosDoFeed(filtro: FiltroFeed) {
  return {
    dias: filtro.dias,
    saudaveis: filtro.saudaveis,
    doenca: filtro.doenca ?? null,
    oeste: filtro.oeste,
    sul: filtro.sul,
    leste: filtro.leste,
    norte: filtro.norte,
  };
}

/**
 * A ocorrência aparece no mapa para os outros: existe, não é inconclusiva e
 * tem posição exibida (anônimo sem município não tem). É o critério de
 * `REGISTROS_PUBLICOS` sem os filtros de período, doença e área: os
 * comentários valem para qualquer ocorrência que o mapa pode mostrar.
 */
export async function registroEstaNoMapa(idRegistro: string): Promise<boolean> {
  const resultado = await db.raw<{ rows: unknown[] }>(
    `SELECT 1
       FROM registro_doenca r
       JOIN usuario u        ON u.id_user = r.id_user
       LEFT JOIN municipio m ON m.codigo_ibge = r.codigo_ibge
      WHERE r.id_registro = :idRegistro
        AND NOT r.inconclusivo
        AND (NOT u.modo_anonimo OR m.centro IS NOT NULL)`,
    { idRegistro },
  );
  return resultado.rows.length > 0;
}

interface RegistroPublicoBruto
  extends Omit<RegistroPublicoLinha, 'municipio' | 'total_comentarios'> {
  codigo_ibge: string | null;
  municipio_nome: string | null;
  municipio_uf: string | null;
  /** count() é bigint, e o driver pg devolve bigint como string. */
  total_comentarios: string;
}

/** Registros públicos na área, os mais recentes primeiro. */
export async function listarRegistrosPublicos(
  filtro: FiltroFeed,
  limite: number,
): Promise<RegistroPublicoLinha[]> {
  const resultado = await db.raw<{ rows: RegistroPublicoBruto[] }>(
    `${REGISTROS_PUBLICOS}
    SELECT id_registro, data_registro, confianca_inferencia, foto_url,
           cultura_nome, doenca_chave, doenca_nome, modo_anonimo,
           codigo_ibge, municipio_nome, municipio_uf,
           ST_Y(exibida) AS latitude,
           ST_X(exibida) AS longitude,
           (SELECT count(*) FROM comentario co
             WHERE co.id_registro = publicos.id_registro) AS total_comentarios
      FROM publicos
     WHERE exibida IS NOT NULL
       AND exibida && ST_MakeEnvelope(:oeste, :sul, :leste, :norte, 4326)
     ORDER BY data_registro DESC, id_registro
     LIMIT :limite`,
    { ...parametrosDoFeed(filtro), limite },
  );

  return resultado.rows.map(
    ({ codigo_ibge, municipio_nome, municipio_uf, total_comentarios, ...resto }) => ({
      ...resto,
      municipio:
        codigo_ibge === null ? null : { codigo_ibge, nome: municipio_nome!, uf: municipio_uf! },
      total_comentarios: Number(total_comentarios),
    }),
  );
}

/**
 * Quantos registros públicos há em cada município cujo centro está na área.
 * O mesmo conjunto do feed de pontos, contado pelo município do registro (que
 * é onde o anônimo aparece). Registro sem município fica fora da contagem.
 */
export async function resumirRegistrosPorMunicipio(
  filtro: FiltroFeed,
): Promise<ResumoMunicipioLinha[]> {
  const resultado = await db.raw<{
    rows: {
      codigo_ibge: string;
      nome: string;
      uf: string;
      latitude: number;
      longitude: number;
      total: string;
    }[];
  }>(
    `${REGISTROS_PUBLICOS}
    SELECT m.codigo_ibge, m.nome, m.uf,
           ST_Y(m.centro) AS latitude,
           ST_X(m.centro) AS longitude,
           count(*) AS total
      FROM publicos p
      JOIN municipio m ON m.codigo_ibge = p.codigo_ibge
     WHERE p.exibida IS NOT NULL
       AND m.centro && ST_MakeEnvelope(:oeste, :sul, :leste, :norte, 4326)
     GROUP BY m.codigo_ibge, m.nome, m.uf, m.centro
     ORDER BY total DESC, m.nome`,
    parametrosDoFeed(filtro),
  );

  return resultado.rows.map((linha) => ({
    municipio: { codigo_ibge: linha.codigo_ibge, nome: linha.nome, uf: linha.uf },
    latitude: linha.latitude,
    longitude: linha.longitude,
    // count() é bigint, e o driver pg devolve bigint como string.
    total: Number(linha.total),
  }));
}
