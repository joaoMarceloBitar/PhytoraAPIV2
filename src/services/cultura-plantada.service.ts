import type {
  CulturaPlantadaInput,
  CulturaPlantadaOutput,
  EditarCulturaPlantadaInput,
  EncerrarCulturaPlantadaInput,
} from '../dtos/cultura-plantada.dto';
import { ErroConflito, ErroDeCampo, ErroNaoEncontrado } from '../erros';
import { buscarCulturaPorId } from '../repositories/cultura.repository';
import {
  atualizarCulturaPlantada,
  buscarCulturaPlantadaDoUsuario,
  buscarCulturaPlantadaPorId,
  criarCulturaPlantada,
  encerrarCulturaPlantada,
  existeCulturaAtivaNoTerreno,
} from '../repositories/cultura-plantada.repository';
import { buscarTerrenoAtivoDoUsuario } from '../repositories/terreno.repository';
import type { CulturaPlantadaLinha } from '../types/terreno.types';

// O "hoje" das regras de data é o do Brasil, não o do servidor: perto da
// meia-noite os dois podem estar em dias diferentes.
const FUSO = 'America/Sao_Paulo';

const CULTURA_NAO_ENCONTRADA = 'Cultura plantada não encontrada.';

/** Data de hoje no Brasil, em `AAAA-MM-DD` (o locale en-CA formata assim). */
export function hoje(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(new Date());
}

/**
 * Safra a partir da data de plantio: julho a dezembro abre a safra daquele ano
 * (`2025/2026`); janeiro a junho pertence à safra que começou no ano anterior.
 */
export function calcularSafra(dataPlantio: string): string {
  const ano = Number(dataPlantio.slice(0, 4));
  const mes = Number(dataPlantio.slice(5, 7));
  return mes >= 7 ? `${ano}/${ano + 1}` : `${ano - 1}/${ano}`;
}

export function paraCulturaPlantadaOutput(linha: CulturaPlantadaLinha): CulturaPlantadaOutput {
  return {
    id_cultura_plantada: linha.id_cultura_plantada,
    id_terreno: linha.id_terreno,
    cultura: { id_cultura: linha.id_cultura, nome: linha.cultura_nome },
    data_plantio: linha.data_plantio,
    safra: linha.safra,
    encerrada_em: linha.encerrada_em,
  };
}

// Datas em `AAAA-MM-DD` comparam certo como texto.
function exigirPlantioAteHoje(dataPlantio: string): void {
  if (dataPlantio > hoje()) {
    throw new ErroDeCampo('data_plantio', 'A data de plantio não pode ser no futuro.');
  }
}

async function buscarSaida(idCulturaPlantada: string): Promise<CulturaPlantadaOutput> {
  return paraCulturaPlantadaOutput((await buscarCulturaPlantadaPorId(idCulturaPlantada))!);
}

export async function adicionar(
  idTerreno: string,
  dados: CulturaPlantadaInput,
  idUser: string,
): Promise<CulturaPlantadaOutput> {
  if (!(await buscarTerrenoAtivoDoUsuario(idTerreno, idUser))) {
    throw new ErroNaoEncontrado('Terreno não encontrado.');
  }

  const cultura = await buscarCulturaPorId(dados.id_cultura);
  if (!cultura) {
    throw new ErroDeCampo('id_cultura', 'Cultura não encontrada no catálogo.');
  }

  exigirPlantioAteHoje(dados.data_plantio);

  const repetida = `Já existe ${cultura.nome} ativa neste terreno. Encerre a atual antes de adicionar outra.`;
  if (await existeCulturaAtivaNoTerreno(idTerreno, cultura.id_cultura)) {
    throw new ErroConflito(repetida);
  }

  let id: string;
  try {
    id = await criarCulturaPlantada({
      id_terreno: idTerreno,
      id_cultura: cultura.id_cultura,
      data_plantio: dados.data_plantio,
      safra: dados.safra ?? calcularSafra(dados.data_plantio),
    });
  } catch (erro) {
    // Dois cadastros simultâneos passam pela checagem acima; o índice único
    // parcial `cultura_plantada_ativa_unica` barra o segundo.
    if ((erro as { code?: string }).code === '23505') {
      throw new ErroConflito(repetida);
    }
    throw erro;
  }

  return buscarSaida(id);
}

export async function editar(
  idCulturaPlantada: string,
  dados: EditarCulturaPlantadaInput,
  idUser: string,
): Promise<CulturaPlantadaOutput> {
  const atual = await buscarCulturaPlantadaDoUsuario(idCulturaPlantada, idUser);
  if (!atual) throw new ErroNaoEncontrado(CULTURA_NAO_ENCONTRADA);

  exigirPlantioAteHoje(dados.data_plantio);
  if (atual.encerrada_em && dados.data_plantio > atual.encerrada_em) {
    throw new ErroDeCampo(
      'data_plantio',
      'A data de plantio não pode ser depois do encerramento da cultura.',
    );
  }

  await atualizarCulturaPlantada(idCulturaPlantada, {
    data_plantio: dados.data_plantio,
    safra: dados.safra ?? calcularSafra(dados.data_plantio),
  });

  return buscarSaida(idCulturaPlantada);
}

/** Encerra a cultura. Não existe o caminho de volta: encerrada não reabre. */
export async function encerrar(
  idCulturaPlantada: string,
  dados: EncerrarCulturaPlantadaInput,
  idUser: string,
): Promise<CulturaPlantadaOutput> {
  const atual = await buscarCulturaPlantadaDoUsuario(idCulturaPlantada, idUser);
  if (!atual) throw new ErroNaoEncontrado(CULTURA_NAO_ENCONTRADA);

  const jaEncerrada = 'Esta cultura já foi encerrada.';
  if (atual.encerrada_em) throw new ErroConflito(jaEncerrada);

  const encerradaEm = dados.encerrada_em ?? hoje();
  if (encerradaEm > hoje()) {
    throw new ErroDeCampo('encerrada_em', 'A data de encerramento não pode ser no futuro.');
  }
  if (encerradaEm < atual.data_plantio) {
    throw new ErroDeCampo(
      'encerrada_em',
      'A data de encerramento não pode ser antes da data de plantio.',
    );
  }

  if (!(await encerrarCulturaPlantada(idCulturaPlantada, encerradaEm))) {
    throw new ErroConflito(jaEncerrada);
  }

  return buscarSaida(idCulturaPlantada);
}
