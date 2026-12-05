/**
 * Dados de DEMONSTRAÇÃO para o mapa (etapa 6): contas, terrenos com soja e
 * registros de doença espalhados em volta de Santa Maria/RS nos últimos 30 dias.
 *
 *   npm run demo:registros   cria (não faz nada se as contas já existirem)
 *   npm run demo:limpar      apaga as contas @phytora.test e tudo delas
 *
 * É um script, e não um seed, de propósito: `npm run seed` roda todos os seeds
 * e encheria qualquer banco de dado falso.
 *
 * Precisa de DEMO_SENHA no .env (a senha das contas de demonstração) e de uma
 * foto de folha: DEMO_FOTO, scripts/folha-teste.jpg ou a primeira imagem de
 * .runtime/uploads/. A mesma foto serve para todos os registros.
 *
 * Contas: demo1 e demo2 em modo anônimo (aparecem pelo centro do município),
 * demo3 não (aparece pelo ponto exato).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import bcrypt from 'bcrypt';

import { env } from '../src/config/env';
import { db, fecharConexao } from '../src/db/knex';
import { armazenamentoFotos, chaveDaUrl } from '../src/infra/fotos';
import { buscarMunicipioDoPonto } from '../src/repositories/municipio.repository';

const DOMINIO = '@phytora.test';
const TOTAL_REGISTROS = 140;
const DIAS = 30;
const DIA_MS = 86_400_000;

const CONTAS = [
  { email: `demo1${DOMINIO}`, nome: 'Demonstração Um', modo_anonimo: true },
  { email: `demo2${DOMINIO}`, nome: 'Demonstração Dois', modo_anonimo: true },
  { email: `demo3${DOMINIO}`, nome: 'Demonstração Três', modo_anonimo: false },
];

// Municípios da região de Santa Maria, com o peso de cada um no sorteio.
const MUNICIPIOS: { codigo_ibge: string; peso: number }[] = [
  { codigo_ibge: '4316907', peso: 6 }, // Santa Maria
  { codigo_ibge: '4310538', peso: 2 }, // Itaara
  { codigo_ibge: '4320651', peso: 2 }, // Silveira Martins
  { codigo_ibge: '4319125', peso: 1 }, // São Martinho da Serra
  { codigo_ibge: '4306379', peso: 2 }, // Dilermando de Aguiar
  { codigo_ibge: '4315503', peso: 1 }, // Restinga Sêca
  { codigo_ibge: '4318432', peso: 1 }, // São João do Polêsine
  { codigo_ibge: '4310751', peso: 1 }, // Ivorá
  { codigo_ibge: '4319406', peso: 1 }, // São Pedro do Sul
];

/** Gerador pseudoaleatório com semente: os mesmos dados a cada execução. */
function mulberry32(semente: number) {
  let a = semente;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const aleatorio = mulberry32(2026);

function sortearPeso<T extends { peso: number }>(itens: T[]): T {
  let r = aleatorio() * itens.reduce((s, i) => s + i.peso, 0);
  for (const item of itens) {
    r -= item.peso;
    if (r <= 0) return item;
  }
  return itens[0]!;
}

/** Desloca um ponto até `km` em direção aleatória. */
function deslocar(lat: number, lng: number, km: number) {
  const angulo = aleatorio() * 2 * Math.PI;
  const distancia = Math.sqrt(aleatorio()) * km;
  return {
    latitude: lat + (distancia / 111.32) * Math.sin(angulo),
    longitude: lng + (distancia / (111.32 * Math.cos((lat * Math.PI) / 180))) * Math.cos(angulo),
  };
}

// Ferrugem é a mais comum na safra; um terço são folhas saudáveis.
function sortearClasse(): string {
  const r = aleatorio();
  if (r < 0.34) return 'ferrugem';
  if (r < 0.48) return 'mancha_alvo';
  if (r < 0.58) return 'mosaico';
  if (r < 0.67) return 'septoria';
  return 'saudavel';
}

function acharFoto(): string {
  const candidatos = [
    process.env.DEMO_FOTO,
    path.join(__dirname, 'folha-teste.jpg'),
    ...(fs.existsSync(env.UPLOAD_DIR)
      ? fs
          .readdirSync(env.UPLOAD_DIR)
          .filter((nome) => /\.(jpe?g|png)$/i.test(nome))
          .map((nome) => path.join(env.UPLOAD_DIR, nome))
      : []),
  ];
  const foto = candidatos.find((c): c is string => !!c && fs.existsSync(c));
  if (!foto) {
    throw new Error(
      'Nenhuma foto de folha encontrada. Defina DEMO_FOTO no .env ou coloque uma em scripts/folha-teste.jpg.',
    );
  }
  return foto;
}

async function criar(): Promise<void> {
  const existentes = await db('usuario').where('email', 'like', `%${DOMINIO}`).count<{ count: string }[]>();
  if (Number(existentes[0]!.count) > 0) {
    console.log('As contas de demonstração já existem. Para recriar: npm run demo:limpar');
    return;
  }

  const senha = process.env.DEMO_SENHA;
  if (!senha || senha.length < 8) {
    throw new Error('Defina DEMO_SENHA no .env (mínimo 8 caracteres): é a senha das contas demo.');
  }

  const soja = await db('cultura').where({ nome: 'soja' }).first<{ id_cultura: string }>();
  if (!soja) throw new Error('Cultura "soja" não encontrada. Rode npm run seed.');
  const doencas = await db('doenca')
    .where({ id_cultura: soja.id_cultura })
    .select<{ id_doenca: string; chave_modelo: string }[]>('id_doenca', 'chave_modelo');
  const idDaDoenca = new Map(doencas.map((d) => [d.chave_modelo, d.id_doenca]));

  const centros = new Map(
    (
      await db('municipio')
        .whereIn(
          'codigo_ibge',
          MUNICIPIOS.map((m) => m.codigo_ibge),
        )
        .select<{ codigo_ibge: string; latitude: number; longitude: number }[]>(
          'codigo_ibge',
          db.raw('ST_Y(centro) AS latitude'),
          db.raw('ST_X(centro) AS longitude'),
        )
    ).map((m) => [m.codigo_ibge, m]),
  );

  // Uma cópia da foto, no armazenamento de verdade (o salvar move o arquivo).
  const temporario = path.join(os.tmpdir(), `phytora-demo-${crypto.randomUUID()}.jpg`);
  fs.copyFileSync(acharFoto(), temporario);
  const foto = await armazenamentoFotos.salvar(temporario);

  const senhaHash = await bcrypt.hash(senha, 12);
  const agora = Date.now();
  let criados = 0;
  let inconclusivos = 0;

  await db.transaction(async (trx) => {
    // Cada conta com dois terrenos com soja, em municípios sorteados.
    const culturas: { id_user: string; id_terreno: string; id_cultura_plantada: string; lat: number; lng: number }[] = [];
    for (const conta of CONTAS) {
      const [usuario] = await trx('usuario')
        .insert({ ...conta, senha_hash: senhaHash })
        .returning<{ id_user: string }[]>('id_user');

      for (let i = 1; i <= 2; i++) {
        const centro = centros.get(sortearPeso(MUNICIPIOS).codigo_ibge)!;
        const ponto = deslocar(centro.latitude, centro.longitude, 4);
        const municipio = await buscarMunicipioDoPonto(ponto.latitude, ponto.longitude, trx);
        const [terreno] = await trx('terreno')
          .insert({
            nome: `Lavoura demo ${i}`,
            area_hectares: Math.round(20 + aleatorio() * 180),
            localizacao: trx.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)', [
              ponto.longitude,
              ponto.latitude,
            ]),
            codigo_ibge: municipio?.codigo_ibge ?? null,
          })
          .returning<{ id_terreno: string }[]>('id_terreno');
        await trx('terreno_usuario').insert({
          id_terreno: terreno!.id_terreno,
          id_user: usuario!.id_user,
          papel: 'proprietario',
        });
        const [cultura] = await trx('cultura_plantada')
          .insert({
            id_terreno: terreno!.id_terreno,
            id_cultura: soja.id_cultura,
            data_plantio: '2026-09-15',
            safra: '2026/2027',
          })
          .returning<{ id_cultura_plantada: string }[]>('id_cultura_plantada');
        culturas.push({
          id_user: usuario!.id_user,
          id_terreno: terreno!.id_terreno,
          id_cultura_plantada: cultura!.id_cultura_plantada,
          lat: ponto.latitude,
          lng: ponto.longitude,
        });
      }
    }

    for (let i = 0; i < TOTAL_REGISTROS; i++) {
      const cultura = culturas[Math.floor(aleatorio() * culturas.length)]!;
      // Foto tirada em algum lugar da lavoura (até 1,5 km do ponto do terreno).
      const ponto = deslocar(cultura.lat, cultura.lng, 1.5);
      const municipio = await buscarMunicipioDoPonto(ponto.latitude, ponto.longitude, trx);
      const classe = sortearClasse();
      const inconclusivo = aleatorio() < 0.1;
      const confianca = inconclusivo ? 0.35 + aleatorio() * 0.2 : 0.62 + aleatorio() * 0.37;
      if (inconclusivo) inconclusivos++;

      await trx('registro_doenca').insert({
        id_user: cultura.id_user,
        id_terreno: cultura.id_terreno,
        id_cultura_plantada: cultura.id_cultura_plantada,
        id_doenca: classe === 'saudavel' ? null : idDaDoenca.get(classe)!,
        classe_modelo: classe,
        confianca_inferencia: confianca,
        inconclusivo,
        top_predicoes: JSON.stringify([{ class: classe, confidence: confianca }]),
        versao_modelo: 'demo',
        foto_url: foto.url,
        localizacao: trx.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)', [
          ponto.longitude,
          ponto.latitude,
        ]),
        precisao_gps_m: Math.round(4 + aleatorio() * 20),
        origem_localizacao: 'gps',
        origem_foto: 'camera',
        codigo_ibge: municipio?.codigo_ibge ?? null,
        data_registro: new Date(agora - aleatorio() * DIAS * DIA_MS),
      });
      criados++;
    }
  });

  console.log(
    `Criadas ${CONTAS.length} contas (${CONTAS.map((c) => c.email).join(', ')}), ` +
      `6 terrenos e ${criados} registros (${inconclusivos} inconclusivos, fora do mapa).`,
  );
}

async function limpar(): Promise<void> {
  const usuarios = await db('usuario')
    .where('email', 'like', `%${DOMINIO}`)
    .pluck<string[]>('id_user');
  if (usuarios.length === 0) {
    console.log('Nenhuma conta de demonstração para apagar.');
    return;
  }

  const fotos = await db('registro_doenca').whereIn('id_user', usuarios).distinct().pluck<string[]>('foto_url');
  const terrenos = await db('terreno_usuario').whereIn('id_user', usuarios).pluck<string[]>('id_terreno');

  // registro_doenca.id_user e comentario.id_user são RESTRICT: registros e
  // comentários saem antes das contas. Comentários de outras pessoas nos
  // registros demo saem junto com eles (CASCADE).
  await db.transaction(async (trx) => {
    await trx('comentario').whereIn('id_user', usuarios).delete();
    await trx('registro_doenca').whereIn('id_user', usuarios).delete();
    await trx('notificacao').whereIn('id_user', usuarios).delete();
    await trx('cultura_plantada').whereIn('id_terreno', terrenos).delete();
    await trx('terreno_usuario').whereIn('id_terreno', terrenos).delete();
    await trx('terreno').whereIn('id_terreno', terrenos).delete();
    await trx('sessao').whereIn('id_user', usuarios).delete();
    await trx('usuario').whereIn('id_user', usuarios).delete();
  });
  for (const url of fotos) await armazenamentoFotos.apagar(chaveDaUrl(url));

  console.log(`Apagadas ${usuarios.length} contas de demonstração e tudo que era delas.`);
}

const acao = process.argv[2] === 'limpar' ? limpar : criar;
acao()
  .catch((erro: unknown) => {
    console.error(erro instanceof Error ? erro.message : erro);
    process.exitCode = 1;
  })
  .finally(() => fecharConexao());
