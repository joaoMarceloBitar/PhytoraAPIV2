import fs from 'node:fs/promises';

import { env } from '../config/env';
import {
  type FeedQuery,
  type FeedRegistrosOutput,
  type MeusRegistrosQuery,
  registroInput,
  type RegistroOutput,
  type RegistroPublicoOutput,
  type ResumoMunicipioOutput,
} from '../dtos/registro.dto';
import { ErroConflito, ErroDeCampo, ErroNaoEncontrado } from '../erros';
import { armazenamentoFotos } from '../infra/fotos';
import { versaoDoModelo } from '../infra/modelo';
import { buscarCulturaPlantadaDoUsuario } from '../repositories/cultura-plantada.repository';
import { buscarDoencaPorClasse } from '../repositories/doenca.repository';
import { buscarMunicipioDoPonto } from '../repositories/municipio.repository';
import {
  buscarRegistroDoAutor,
  criarRegistro,
  listarRegistrosDoTerreno,
  listarRegistrosDoUsuario,
  listarRegistrosPublicos,
  resumirRegistrosPorMunicipio,
} from '../repositories/registro.repository';
import { buscarTerrenoAtivoDoUsuario } from '../repositories/terreno.repository';
import type { RegistroLinha, RegistroPublicoLinha } from '../types/registro.types';
import { classificar } from './inference.service';

const CULTURA_COM_MODELO = 'soja';

const CLASSE_SAUDAVEL = 'saudavel';

const LIMITE_DO_TERRENO = 50;

const LIMITE_DO_USUARIO = 500;

const LIMITE_FEED = 300;

export function paraRegistroOutput(linha: RegistroLinha): RegistroOutput {
  return {
    id_registro: linha.id_registro,
    id_terreno: linha.id_terreno,
    id_cultura_plantada: linha.id_cultura_plantada,
    cultura: { id_cultura: linha.id_cultura, nome: linha.cultura_nome },
    doenca:
      linha.id_doenca === null ? null : { id_doenca: linha.id_doenca, nome: linha.doenca_nome! },
    classe_modelo: linha.classe_modelo,
    confianca: linha.confianca_inferencia,
    inconclusivo: linha.inconclusivo,
    top_predicoes: linha.top_predicoes.map((p) => ({ classe: p.class, confianca: p.confidence })),
    versao_modelo: linha.versao_modelo,
    foto_url: linha.foto_url,
    localizacao: { latitude: linha.latitude, longitude: linha.longitude },
    precisao_gps_m: linha.precisao_gps_m,
    origem_localizacao: linha.origem_localizacao,
    origem_foto: linha.origem_foto,
    municipio: linha.municipio,
    data_registro: linha.data_registro.toISOString(),
  };
}

export async function registrar(
  caminhoTemporario: string,
  corpo: unknown,
  idUser: string,
): Promise<RegistroOutput> {
  try {
    const dados = registroInput.parse(corpo ?? {});
    const cultura = await buscarCulturaPlantadaDoUsuario(dados.id_cultura_plantada, idUser);
    if (!cultura) throw new ErroNaoEncontrado('Cultura plantada não encontrada.');
    if (cultura.encerrada_em) {
      throw new ErroConflito('Esta cultura já foi encerrada. Diagnósticos só em culturas ativas.');
    }
    if (cultura.cultura_nome !== CULTURA_COM_MODELO) {
      throw new ErroDeCampo(
        'id_cultura_plantada',
        'O diagnóstico por foto ainda só reconhece doenças da soja.',
      );
    }

    const terreno = (await buscarTerrenoAtivoDoUsuario(cultura.id_terreno, idUser))!;

    const usarGps = dados.origem_foto === 'camera' && dados.latitude !== undefined;
    const latitude = usarGps ? dados.latitude! : terreno.latitude;
    const longitude = usarGps ? dados.longitude! : terreno.longitude;

    const resultado = await classificar(caminhoTemporario);

    let idDoenca: string | null = null;
    if (resultado.predictedClass !== CLASSE_SAUDAVEL) {
      const doenca = await buscarDoencaPorClasse(cultura.id_cultura, resultado.predictedClass);
      if (!doenca) {
        throw new Error(
          `A classe "${resultado.predictedClass}" do modelo não tem doença no catálogo da soja.`,
        );
      }
      idDoenca = doenca.id_doenca;
    }

    const municipio = await buscarMunicipioDoPonto(latitude, longitude);
    const foto = await armazenamentoFotos.salvar(caminhoTemporario);

    let idRegistro: string;
    try {
      idRegistro = await criarRegistro({
        id_user: idUser,
        id_terreno: cultura.id_terreno,
        id_cultura_plantada: cultura.id_cultura_plantada,
        id_doenca: idDoenca,
        classe_modelo: resultado.predictedClass,
        confianca_inferencia: resultado.confidence,
        inconclusivo: resultado.confidence < env.REGISTRO_CONFIANCA_MINIMA,
        top_predicoes: resultado.topPredictions,
        versao_modelo: versaoDoModelo(),
        foto_url: foto.url,
        latitude,
        longitude,
        precisao_gps_m: usarGps ? (dados.precisao ?? null) : null,
        origem_localizacao: usarGps ? 'gps' : 'terreno',
        origem_foto: dados.origem_foto,
        codigo_ibge: municipio?.codigo_ibge ?? null,
      });
    } catch (erro) {
      await armazenamentoFotos.apagar(foto.chave);
      throw erro;
    }

    return paraRegistroOutput((await buscarRegistroDoAutor(idRegistro, idUser))!);
  } finally {
    await fs.rm(caminhoTemporario, { force: true });
  }
}

export async function buscar(idRegistro: string, idUser: string): Promise<RegistroOutput> {
  const registro = await buscarRegistroDoAutor(idRegistro, idUser);
  if (!registro) throw new ErroNaoEncontrado('Registro não encontrado.');
  return paraRegistroOutput(registro);
}

export async function listarDoTerreno(
  idTerreno: string,
  idUser: string,
): Promise<RegistroOutput[]> {
  if (!(await buscarTerrenoAtivoDoUsuario(idTerreno, idUser))) {
    throw new ErroNaoEncontrado('Terreno não encontrado.');
  }
  return (await listarRegistrosDoTerreno(idTerreno, LIMITE_DO_TERRENO)).map(paraRegistroOutput);
}

export async function listarDoUsuario(
  filtro: MeusRegistrosQuery,
  idUser: string,
): Promise<RegistroOutput[]> {
  return (await listarRegistrosDoUsuario(idUser, filtro.dias, LIMITE_DO_USUARIO)).map(
    paraRegistroOutput,
  );
}

export function paraRegistroPublicoOutput(linha: RegistroPublicoLinha): RegistroPublicoOutput {
  const precisao = linha.modo_anonimo ? 'municipio' : 'exato';
  if (precisao === 'municipio' && !linha.municipio) {
    throw new Error(`Registro anônimo ${linha.id_registro} sem município no feed público.`);
  }
  return {
    id_registro: linha.id_registro,
    doenca:
      linha.doenca_chave === null
        ? null
        : { chave: linha.doenca_chave, nome: linha.doenca_nome! },
    cultura: linha.cultura_nome,
    data_registro: linha.data_registro.toISOString(),
    confianca: linha.confianca_inferencia,
    foto_url: linha.foto_url,
    precisao,
    localizacao: { latitude: linha.latitude, longitude: linha.longitude },
    municipio: linha.municipio,
    total_comentarios: linha.total_comentarios,
  };
}

export async function listarFeed(filtro: FeedQuery): Promise<FeedRegistrosOutput> {
  const linhas = await listarRegistrosPublicos(filtro, LIMITE_FEED + 1);
  return {
    registros: linhas.slice(0, LIMITE_FEED).map(paraRegistroPublicoOutput),
    truncado: linhas.length > LIMITE_FEED,
  };
}

export async function resumirFeed(filtro: FeedQuery): Promise<ResumoMunicipioOutput[]> {
  return (await resumirRegistrosPorMunicipio(filtro)).map((linha) => ({
    municipio: linha.municipio,
    centro: { latitude: linha.latitude, longitude: linha.longitude },
    total: linha.total,
  }));
}
