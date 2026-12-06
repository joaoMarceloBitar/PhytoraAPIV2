import { z } from 'zod';

export const localizacaoSchema = z.object(
  {
    latitude: z
      .number({ error: 'latitude precisa ser um número.' })
      .min(-90, 'latitude precisa estar entre -90 e 90.')
      .max(90, 'latitude precisa estar entre -90 e 90.'),
    longitude: z
      .number({ error: 'longitude precisa ser um número.' })
      .min(-180, 'longitude precisa estar entre -180 e 180.')
      .max(180, 'longitude precisa estar entre -180 e 180.'),
  },
  { error: 'Localização é obrigatória.' },
);

export type Localizacao = z.infer<typeof localizacaoSchema>;
