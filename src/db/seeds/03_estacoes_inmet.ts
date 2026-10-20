import fs from 'node:fs';
import path from 'node:path';

import type { Knex } from 'knex';

interface EstacaoInmetJson {
  codigo: string;
  nome: string;
  uf: string;
  latitude: number;
  longitude: number;
  altitude: number | null;
  situacao: string | null;
  tipo: string | null;
  data_inicio_operacao: string | null;
  data_fim_operacao: string | null;
}

const ARQUIVO = path.join(__dirname, 'data', 'estacoes-inmet.json');
const TAMANHO_LOTE = 200;

export async function seed(knex: Knex): Promise<void> {
  if (!fs.existsSync(ARQUIVO)) {
    throw new Error(
      `Catálogo de estações não encontrado em ${ARQUIVO}. Rode "npm run inmet:estacoes" primeiro.`,
    );
  }

  const estacoes = JSON.parse(
    fs.readFileSync(ARQUIVO, 'utf8'),
  ) as EstacaoInmetJson[];

  const linhas = estacoes.map((estacao) => ({
    codigo: estacao.codigo,
    nome: estacao.nome,
    uf: estacao.uf,
    // Atenção à ordem: ST_MakePoint recebe (longitude, latitude).
    localizacao: knex.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)', [
      estacao.longitude,
      estacao.latitude,
    ]),
    altitude: estacao.altitude,
    situacao: estacao.situacao,
    tipo: estacao.tipo,
    data_inicio_operacao: estacao.data_inicio_operacao,
    data_fim_operacao: estacao.data_fim_operacao,
    atualizado_em: knex.fn.now(),
  }));

  for (let inicio = 0; inicio < linhas.length; inicio += TAMANHO_LOTE) {
    await knex('estacao_inmet')
      .insert(linhas.slice(inicio, inicio + TAMANHO_LOTE))
      .onConflict('codigo')
      .merge();
  }
}
