import type { CulturaPlantadaOutput } from '../dtos/cultura-plantada.dto';
import type {
  TerrenoDetalheOutput,
  TerrenoInput,
  TerrenoOutput,
} from '../dtos/terreno.dto';
import { ErroConflito, ErroNaoEncontrado } from '../erros';
import {
  encerrarCulturasAtivasDoTerreno,
  listarCulturasDosTerrenos,
} from '../repositories/cultura-plantada.repository';
import { buscarMunicipioDoPonto } from '../repositories/municipio.repository';
import {
  arquivarTerreno,
  atualizarTerreno,
  buscarTerrenoAtivoDoUsuario,
  criarTerreno,
  existeTerrenoAtivoComNome,
  listarTerrenosAtivosDoUsuario,
  travarTerrenosDoUsuario,
} from '../repositories/terreno.repository';
import { emTransacao } from '../repositories/transacao';
import type { TerrenoLinha } from '../types/terreno.types';
import { hoje, paraCulturaPlantadaOutput } from './cultura-plantada.service';

// Terreno de outro usuário responde igual a um que não existe (404, não 403):
// a resposta não revela que aquele id existe.
const TERRENO_NAO_ENCONTRADO = 'Terreno não encontrado.';

function nomeRepetido(nome: string): ErroConflito {
  return new ErroConflito(`Você já tem um terreno chamado "${nome}". Escolha outro nome.`);
}

function paraTerrenoOutput(
  linha: TerrenoLinha,
  culturasAtivas: CulturaPlantadaOutput[],
): TerrenoOutput {
  return {
    id_terreno: linha.id_terreno,
    nome: linha.nome,
    area_hectares: linha.area_hectares,
    localizacao: { latitude: linha.latitude, longitude: linha.longitude },
    municipio: linha.municipio,
    criado_em: linha.criado_em.toISOString(),
    culturas_ativas: culturasAtivas,
  };
}

/** Terrenos ativos do usuário em ordem alfabética, com as culturas ativas. */
export async function listar(idUser: string): Promise<TerrenoOutput[]> {
  const terrenos = await listarTerrenosAtivosDoUsuario(idUser);
  const culturas = await listarCulturasDosTerrenos(
    terrenos.map((t) => t.id_terreno),
    { apenasAtivas: true },
  );

  // Ordenado aqui, e não no SQL, para seguir as regras do português
  // (acentos e maiúsculas não mudam a posição).
  terrenos.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }));

  return terrenos.map((terreno) =>
    paraTerrenoOutput(
      terreno,
      culturas.filter((c) => c.id_terreno === terreno.id_terreno).map(paraCulturaPlantadaOutput),
    ),
  );
}

export async function buscar(idTerreno: string, idUser: string): Promise<TerrenoDetalheOutput> {
  const terreno = await buscarTerrenoAtivoDoUsuario(idTerreno, idUser);
  if (!terreno) throw new ErroNaoEncontrado(TERRENO_NAO_ENCONTRADO);

  const culturas = (await listarCulturasDosTerrenos([idTerreno], { apenasAtivas: false })).map(
    paraCulturaPlantadaOutput,
  );

  return {
    ...paraTerrenoOutput(
      terreno,
      culturas.filter((c) => c.encerrada_em === null),
    ),
    culturas_encerradas: culturas.filter((c) => c.encerrada_em !== null),
  };
}

export async function criar(dados: TerrenoInput, idUser: string): Promise<TerrenoDetalheOutput> {
  const { latitude, longitude } = dados.localizacao;
  const municipio = await buscarMunicipioDoPonto(latitude, longitude);

  const idTerreno = await emTransacao(async (trx) => {
    await travarTerrenosDoUsuario(idUser, trx);
    if (await existeTerrenoAtivoComNome(idUser, dados.nome, trx)) {
      throw nomeRepetido(dados.nome);
    }
    return criarTerreno(
      {
        nome: dados.nome,
        area_hectares: dados.area_hectares,
        latitude,
        longitude,
        codigo_ibge: municipio?.codigo_ibge ?? null,
      },
      idUser,
      trx,
    );
  });

  return buscar(idTerreno, idUser);
}

/** PUT com o objeto completo. O município é recalculado se o ponto mudou. */
export async function atualizar(
  idTerreno: string,
  dados: TerrenoInput,
  idUser: string,
): Promise<TerrenoDetalheOutput> {
  const { latitude, longitude } = dados.localizacao;

  await emTransacao(async (trx) => {
    await travarTerrenosDoUsuario(idUser, trx);

    const atual = await buscarTerrenoAtivoDoUsuario(idTerreno, idUser, trx);
    if (!atual) throw new ErroNaoEncontrado(TERRENO_NAO_ENCONTRADO);

    if (await existeTerrenoAtivoComNome(idUser, dados.nome, trx, idTerreno)) {
      throw nomeRepetido(dados.nome);
    }

    const pontoMudou = atual.latitude !== latitude || atual.longitude !== longitude;
    const municipio = pontoMudou
      ? await buscarMunicipioDoPonto(latitude, longitude, trx)
      : atual.municipio;

    await atualizarTerreno(
      idTerreno,
      {
        nome: dados.nome,
        area_hectares: dados.area_hectares,
        latitude,
        longitude,
        codigo_ibge: municipio?.codigo_ibge ?? null,
      },
      trx,
    );
  });

  return buscar(idTerreno, idUser);
}

/**
 * "Excluir" no app. O terreno some das listas, as culturas ativas são
 * encerradas hoje, e os registros de doença feitos nele continuam no mapa.
 */
export async function arquivar(idTerreno: string, idUser: string): Promise<void> {
  await emTransacao(async (trx) => {
    await travarTerrenosDoUsuario(idUser, trx);

    if (!(await buscarTerrenoAtivoDoUsuario(idTerreno, idUser, trx))) {
      throw new ErroNaoEncontrado(TERRENO_NAO_ENCONTRADO);
    }

    await encerrarCulturasAtivasDoTerreno(idTerreno, hoje(), trx);
    await arquivarTerreno(idTerreno, trx);
  });
}
