import { z } from 'zod';

import type { CulturaPlantadaOutput } from './cultura-plantada.dto';
import { type Localizacao, localizacaoSchema } from './localizacao.dto';

// --- Input -----------------------------------------------------------------

// Serve para o POST e para o PUT: o PUT recebe o objeto completo.
// Área ausente ou nula = não informada.
export const terrenoInput = z.object({
  nome: z
    .string({ error: 'Nome é obrigatório.' })
    .trim()
    .min(1, 'Nome é obrigatório.')
    .max(80, 'O nome pode ter no máximo 80 caracteres.'),
  area_hectares: z
    .number({ error: 'A área precisa ser um número.' })
    .positive('A área precisa ser maior que zero.')
    .max(100_000, 'A área pode ser de no máximo 100.000 hectares.')
    .nullish()
    .transform((valor) => valor ?? null),
  localizacao: localizacaoSchema,
});
export type TerrenoInput = z.infer<typeof terrenoInput>;

// --- Output ----------------------------------------------------------------

export interface MunicipioOutput {
  codigo_ibge: string;
  nome: string;
  uf: string;
}

/** Como o terreno aparece na lista. */
export interface TerrenoOutput {
  id_terreno: string;
  nome: string;
  area_hectares: number | null;
  localizacao: Localizacao;
  municipio: MunicipioOutput | null;
  criado_em: string;
  culturas_ativas: CulturaPlantadaOutput[];
}

/** Detalhe do terreno: a lista mais o histórico de culturas encerradas. */
export interface TerrenoDetalheOutput extends TerrenoOutput {
  culturas_encerradas: CulturaPlantadaOutput[];
}
