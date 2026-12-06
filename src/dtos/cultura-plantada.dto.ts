import { z } from 'zod';

const data = (campo: string) =>
  z.iso.date({ error: `${campo} precisa estar no formato AAAA-MM-DD.` });

const safra = z
  .string({ error: 'A safra precisa ser um texto.' })
  .trim()
  .regex(/^\d{4}\/\d{4}$/, 'A safra precisa estar no formato 2025/2026.')
  .refine((valor) => {
    const [inicio, fim] = valor.split('/').map(Number);
    return fim === inicio! + 1;
  }, 'A safra precisa ser de dois anos seguidos, como 2025/2026.');

export const culturaPlantadaInput = z.object({
  id_cultura: z.uuid({ error: 'Escolha uma cultura do catálogo.' }),
  data_plantio: data('A data de plantio'),
  safra: safra.optional(),
});
export type CulturaPlantadaInput = z.infer<typeof culturaPlantadaInput>;

export const editarCulturaPlantadaInput = z.object({
  data_plantio: data('A data de plantio'),
  safra: safra.optional(),
});
export type EditarCulturaPlantadaInput = z.infer<typeof editarCulturaPlantadaInput>;

export const encerrarCulturaPlantadaInput = z.object({
  encerrada_em: data('A data de encerramento').optional(),
});
export type EncerrarCulturaPlantadaInput = z.infer<typeof encerrarCulturaPlantadaInput>;

export interface CulturaOutput {
  id_cultura: string;
  nome: string;
}

export interface CulturaPlantadaOutput {
  id_cultura_plantada: string;
  id_terreno: string;
  cultura: CulturaOutput;
  data_plantio: string;
  safra: string;
  encerrada_em: string | null;
}
