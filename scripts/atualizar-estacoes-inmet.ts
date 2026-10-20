/**
 * Baixa o catálogo de estações automáticas do INMET e salva em
 * src/db/seeds/data/estacoes-inmet.json, que é o que o seed consome.
 *
 * Rodar com: npm run inmet:estacoes
 *
 * O catálogo muda pouco (estações novas/desativadas), por isso fica versionado
 * como JSON em vez de ser buscado na API a cada seed.
 */
import fs from 'node:fs';
import path from 'node:path';

const URL_ESTACOES = 'https://apitempo.inmet.gov.br/estacoes/T';

// A API do INMET devolve corpo vazio sem User-Agent.
const USER_AGENT = 'Phytora/2.0 (projeto academico)';

const DESTINO = path.resolve(
  __dirname,
  '..',
  'src',
  'db',
  'seeds',
  'data',
  'estacoes-inmet.json',
);

interface EstacaoApiInmet {
  CD_ESTACAO: string;
  DC_NOME: string;
  SG_ESTADO: string;
  VL_LATITUDE: string;
  VL_LONGITUDE: string;
  VL_ALTITUDE: string | null;
  CD_SITUACAO: string | null;
  TP_ESTACAO: string | null;
  DT_INICIO_OPERACAO: string | null;
  DT_FIM_OPERACAO: string | null;
}

export interface EstacaoInmet {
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

function paraNumero(valor: string | null): number | null {
  if (valor === null || valor.trim() === '') return null;
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : null;
}

async function main(): Promise<void> {
  console.log(`Baixando estações do INMET: ${URL_ESTACOES}`);

  const resposta = await fetch(URL_ESTACOES, {
    headers: { 'User-Agent': USER_AGENT },
  });

  if (!resposta.ok) {
    throw new Error(`INMET respondeu ${resposta.status} ${resposta.statusText}`);
  }

  const bruto = (await resposta.json()) as EstacaoApiInmet[];

  const estacoes: EstacaoInmet[] = bruto
    .map((estacao) => ({
      codigo: estacao.CD_ESTACAO,
      nome: estacao.DC_NOME,
      uf: estacao.SG_ESTADO,
      latitude: paraNumero(estacao.VL_LATITUDE),
      longitude: paraNumero(estacao.VL_LONGITUDE),
      altitude: paraNumero(estacao.VL_ALTITUDE),
      situacao: estacao.CD_SITUACAO,
      tipo: estacao.TP_ESTACAO,
      data_inicio_operacao: estacao.DT_INICIO_OPERACAO,
      data_fim_operacao: estacao.DT_FIM_OPERACAO,
    }))
    // Sem coordenada a estação é inútil para o lookup espacial.
    .filter(
      (estacao): estacao is EstacaoInmet =>
        estacao.latitude !== null && estacao.longitude !== null,
    )
    .sort((a, b) => a.codigo.localeCompare(b.codigo));

  fs.mkdirSync(path.dirname(DESTINO), { recursive: true });
  fs.writeFileSync(DESTINO, `${JSON.stringify(estacoes, null, 2)}\n`, 'utf8');

  const porUf = estacoes.reduce<Record<string, number>>((acc, estacao) => {
    acc[estacao.uf] = (acc[estacao.uf] ?? 0) + 1;
    return acc;
  }, {});
  const operantes = estacoes.filter((e) => e.situacao === 'Operante').length;

  console.log(`Estações salvas: ${estacoes.length} (${operantes} operantes)`);
  console.log(`No RS: ${porUf.RS ?? 0}`);
  console.log(`Arquivo: ${DESTINO}`);
}

void main().catch((erro: unknown) => {
  console.error('Falha ao atualizar as estações do INMET:');
  console.error(erro);
  process.exit(1);
});
