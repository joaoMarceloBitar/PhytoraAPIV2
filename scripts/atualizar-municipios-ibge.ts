/**
 * Baixa a malha de municípios do IBGE (contornos) e os nomes/UFs, junta tudo
 * e salva em src/db/seeds/data/municipios-ibge.json.gz, que é o que o seed consome.
 *
 * Rodar com: npm run ibge:municipios
 *
 * Mesmo raciocínio do catálogo do INMET: a malha muda raramente, então fica
 * versionada em vez de ser buscada a cada seed. Compactada porque o JSON puro
 * tem ~12 MB.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// Qualidade "intermediaria" (~100 pontos por município). A "minima" erra o
// município de terrenos a algumas centenas de metros da divisa.
const URL_MALHA =
  'https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR' +
  '?intrarregiao=municipio&formato=application/vnd.geo%2Bjson&qualidade=intermediaria';

// A malha só traz o código; nome e UF vêm da API de localidades.
// "nivelado" devolve cada município numa linha plana, com a UF já resolvida.
const URL_LOCALIDADES =
  'https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado';

const DESTINO = path.resolve(
  __dirname,
  '..',
  'src',
  'db',
  'seeds',
  'data',
  'municipios-ibge.json.gz',
);

interface FeatureMalha {
  properties: { codarea: string };
  geometry: { type: 'Polygon' | 'MultiPolygon'; coordinates: unknown };
}

interface LocalidadeNivelada {
  'municipio-id': number;
  'municipio-nome': string;
  'UF-sigla': string;
}

export interface MunicipioIbge {
  codigo_ibge: string;
  nome: string;
  uf: string;
  /** Geometria GeoJSON (Polygon ou MultiPolygon), em longitude/latitude. */
  geometria: FeatureMalha['geometry'];
}

async function baixarJson<T>(url: string): Promise<T> {
  const resposta = await fetch(url);
  if (!resposta.ok) {
    throw new Error(`IBGE respondeu ${resposta.status} ${resposta.statusText} para ${url}`);
  }
  return (await resposta.json()) as T;
}

async function main(): Promise<void> {
  console.log('Baixando a malha de municípios do IBGE...');
  const malha = await baixarJson<{ features: FeatureMalha[] }>(URL_MALHA);

  console.log('Baixando nomes e UFs...');
  const localidades = await baixarJson<LocalidadeNivelada[]>(URL_LOCALIDADES);

  const porCodigo = new Map(
    localidades.map((l) => [String(l['municipio-id']), l] as const),
  );

  const semNome: string[] = [];
  const municipios: MunicipioIbge[] = [];

  for (const feature of malha.features) {
    const codigo = feature.properties.codarea;
    const localidade = porCodigo.get(codigo);
    if (!localidade) {
      semNome.push(codigo);
      continue;
    }
    municipios.push({
      codigo_ibge: codigo,
      nome: localidade['municipio-nome'],
      uf: localidade['UF-sigla'],
      geometria: feature.geometry,
    });
  }

  // Municípios criados depois da última malha publicada existem na API de
  // localidades mas ainda não têm contorno: ficam de fora até a malha nova.
  const codigosNaMalha = new Set(municipios.map((m) => m.codigo_ibge));
  const semContorno = localidades
    .filter((l) => !codigosNaMalha.has(String(l['municipio-id'])))
    .map((l) => `${l['municipio-nome']}/${l['UF-sigla']}`);

  municipios.sort((a, b) => a.codigo_ibge.localeCompare(b.codigo_ibge));

  fs.mkdirSync(path.dirname(DESTINO), { recursive: true });
  fs.writeFileSync(DESTINO, zlib.gzipSync(JSON.stringify(municipios), { level: 9 }));

  const tamanhoMb = (fs.statSync(DESTINO).size / 1024 / 1024).toFixed(1);
  console.log(`Municípios salvos: ${municipios.length}`);
  if (semNome.length) console.log(`Na malha sem nome (ignorados): ${semNome.join(', ')}`);
  if (semContorno.length) console.log(`Sem contorno na malha: ${semContorno.join(', ')}`);
  console.log(`Arquivo: ${DESTINO} (${tamanhoMb} MB)`);
}

void main().catch((erro: unknown) => {
  console.error('Falha ao atualizar os municípios do IBGE:');
  console.error(erro);
  process.exit(1);
});
