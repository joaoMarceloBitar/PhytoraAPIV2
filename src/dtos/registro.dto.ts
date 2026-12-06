import { z } from 'zod';

import type { CulturaOutput } from './cultura-plantada.dto';
import type { Localizacao } from './localizacao.dto';
import type { MunicipioOutput } from './terreno.dto';

const opcional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((valor) => (valor === '' ? undefined : valor), schema.optional());

export const registroInput = z
  .object({
    id_cultura_plantada: z.uuid({ error: 'Escolha a cultura plantada.' }),
    origem_foto: z.enum(['camera', 'galeria'], {
      error: 'origem_foto precisa ser "camera" ou "galeria".',
    }),
    latitude: opcional(
      z.coerce
        .number({ error: 'latitude precisa ser um número.' })
        .min(-90, 'latitude precisa estar entre -90 e 90.')
        .max(90, 'latitude precisa estar entre -90 e 90.'),
    ),
    longitude: opcional(
      z.coerce
        .number({ error: 'longitude precisa ser um número.' })
        .min(-180, 'longitude precisa estar entre -180 e 180.')
        .max(180, 'longitude precisa estar entre -180 e 180.'),
    ),
    precisao: opcional(z.coerce.number().nonnegative('precisao não pode ser negativa.')),
  })
  .refine((dados) => (dados.latitude === undefined) === (dados.longitude === undefined), {
    message: 'Envie latitude e longitude juntas.',
    path: ['latitude'],
  });
export type RegistroInput = z.infer<typeof registroInput>;

const coordenada = (nome: string, limite: number) =>
  z.coerce
    .number({ error: `${nome} precisa ser um número.` })
    .min(-limite, `${nome} precisa estar entre -${limite} e ${limite}.`)
    .max(limite, `${nome} precisa estar entre -${limite} e ${limite}.`);

export const PERIODOS_FEED = [7, 14, 30] as const;

const filtrosDoFeed = z.object({
  norte: coordenada('norte', 90),
  sul: coordenada('sul', 90),
  leste: coordenada('leste', 180),
  oeste: coordenada('oeste', 180),
  dias: z.coerce
    .number({ error: 'dias precisa ser 7, 14 ou 30.' })
    .refine((d) => (PERIODOS_FEED as readonly number[]).includes(d), 'dias precisa ser 7, 14 ou 30.')
    .default(30),
  doenca: z
    .enum(['ferrugem', 'mancha_alvo', 'mosaico', 'septoria'], {
      error: 'doenca precisa ser ferrugem, mancha_alvo, mosaico ou septoria.',
    })
    .optional(),
  saudaveis: z
    .enum(['true', 'false'], { error: 'saudaveis precisa ser "true" ou "false".' })
    .default('false')
    .transform((valor) => valor === 'true'),
});

export const feedQuery = (maxGraus: number) =>
  filtrosDoFeed
    .refine((a) => a.norte > a.sul, { message: 'norte precisa ser maior que sul.', path: ['norte'] })
    .refine((a) => a.leste > a.oeste, {
      message: 'leste precisa ser maior que oeste.',
      path: ['leste'],
    })
    .refine((a) => a.norte - a.sul <= maxGraus && a.leste - a.oeste <= maxGraus, {
      message: `Área grande demais (máximo ${maxGraus}°). Aproxime o mapa.`,
      path: ['norte'],
    });
export type FeedQuery = z.infer<ReturnType<typeof feedQuery>>;

export const meusRegistrosQuery = z.object({
  dias: z.coerce
    .number({ error: 'dias precisa ser um número inteiro entre 1 e 365.' })
    .int('dias precisa ser um número inteiro entre 1 e 365.')
    .min(1, 'dias precisa ser um número inteiro entre 1 e 365.')
    .max(365, 'dias precisa ser um número inteiro entre 1 e 365.')
    .default(30),
});
export type MeusRegistrosQuery = z.infer<typeof meusRegistrosQuery>;

export interface PredicaoOutput {
  classe: string;
  confianca: number;
}

export interface RegistroOutput {
  id_registro: string;
  id_terreno: string;
  id_cultura_plantada: string;
  cultura: CulturaOutput;
  doenca: { id_doenca: string; nome: string } | null;
  classe_modelo: string;
  confianca: number;
  inconclusivo: boolean;
  top_predicoes: PredicaoOutput[];
  versao_modelo: string;
  foto_url: string;
  localizacao: Localizacao;
  precisao_gps_m: number | null;
  origem_localizacao: 'gps' | 'terreno';
  origem_foto: 'camera' | 'galeria';
  municipio: MunicipioOutput | null;
  data_registro: string;
}

export interface RegistroPublicoOutput {
  id_registro: string;
  doenca: { chave: string; nome: string } | null;
  cultura: string;
  data_registro: string;
  confianca: number;
  foto_url: string;
  precisao: 'exato' | 'municipio';
  localizacao: Localizacao;
  municipio: MunicipioOutput | null;
  total_comentarios: number;
}

export interface FeedRegistrosOutput {
  registros: RegistroPublicoOutput[];
  truncado: boolean;
}

export interface ResumoMunicipioOutput {
  municipio: MunicipioOutput;
  centro: Localizacao;
  total: number;
}
