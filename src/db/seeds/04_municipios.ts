import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

import type { Knex } from 'knex';

interface MunicipioJson {
  codigo_ibge: string;
  nome: string;
  uf: string;
  geometria: unknown;
}

const ARQUIVO = path.join(__dirname, 'data', 'municipios-ibge.json.gz');
const TAMANHO_LOTE = 100;

export async function seed(knex: Knex): Promise<void> {
  if (!fs.existsSync(ARQUIVO)) {
    throw new Error(
      `Malha de municípios não encontrada em ${ARQUIVO}. Rode "npm run ibge:municipios" primeiro.`,
    );
  }

  const municipios = JSON.parse(
    zlib.gunzipSync(fs.readFileSync(ARQUIVO)).toString('utf8'),
  ) as MunicipioJson[];

  // A simplificação da malha pode gerar polígonos inválidos (auto-interseção),
  // e o ST_Covers falha neles. ST_MakeValid corrige; o CollectionExtract(…, 3)
  // descarta linhas/pontos que a correção às vezes produz; ST_Multi padroniza
  // tudo como MultiPolygon.
  const GEOMETRIA =
    'ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON(?), 4326)), 3))';

  const linhas = municipios.map((municipio) => {
    const geojson = JSON.stringify(municipio.geometria);
    return {
      codigo_ibge: municipio.codigo_ibge,
      nome: municipio.nome,
      uf: municipio.uf,
      geometria: knex.raw(GEOMETRIA, [geojson]),
      // Onde o município aparece no mapa (ver migration municipio_centro).
      centro: knex.raw(`ST_PointOnSurface(${GEOMETRIA})`, [geojson]),
    };
  });

  for (let inicio = 0; inicio < linhas.length; inicio += TAMANHO_LOTE) {
    await knex('municipio')
      .insert(linhas.slice(inicio, inicio + TAMANHO_LOTE))
      .onConflict('codigo_ibge')
      .merge();
  }
}
