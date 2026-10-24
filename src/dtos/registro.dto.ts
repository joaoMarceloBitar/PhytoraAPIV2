import { z } from 'zod';

import type { CulturaOutput } from './cultura-plantada.dto';
import type { Localizacao } from './localizacao.dto';
import type { MunicipioOutput } from './terreno.dto';

// --- Input -----------------------------------------------------------------

// Chega em multipart/form-data: todo campo é texto, por isso os números passam
// por `z.coerce`. Campo vazio conta como ausente.
const opcional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((valor) => (valor === '' ? undefined : valor), schema.optional());

export const registroInput = z
  .object({
    id_cultura_plantada: z.uuid({ error: 'Escolha a cultura plantada.' }),
    origem_foto: z.enum(['camera', 'galeria'], {
      error: 'origem_foto precisa ser "camera" ou "galeria".',
    }),
    // GPS no momento da foto. Ausente (galeria ou GPS que falhou): a API usa o
    // ponto do terreno.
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

// --- Output ----------------------------------------------------------------

export interface PredicaoOutput {
  classe: string;
  confianca: number;
}

/** Visão do dono do registro: tudo, inclusive o ponto exato. */
export interface RegistroOutput {
  id_registro: string;
  id_terreno: string;
  id_cultura_plantada: string;
  cultura: CulturaOutput;
  /** Nulo quando a folha foi classificada como saudável. */
  doenca: { id_doenca: string; nome: string } | null;
  classe_modelo: string;
  confianca: number;
  inconclusivo: boolean;
  top_predicoes: PredicaoOutput[];
  versao_modelo: string;
  /** Relativa ao endereço da API. */
  foto_url: string;
  localizacao: Localizacao;
  precisao_gps_m: number | null;
  origem_localizacao: 'gps' | 'terreno';
  origem_foto: 'camera' | 'galeria';
  municipio: MunicipioOutput | null;
  data_registro: string;
}
