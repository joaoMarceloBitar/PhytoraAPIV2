import { z } from 'zod';

export const TAMANHO_MAXIMO_COMENTARIO = 500;

export const comentarioInput = z.object({
  texto: z
    .string({ error: 'Escreva o comentário.' })
    .trim()
    .min(1, 'Escreva o comentário.')
    .max(
      TAMANHO_MAXIMO_COMENTARIO,
      `O comentário pode ter até ${TAMANHO_MAXIMO_COMENTARIO} caracteres.`,
    ),
});
export type ComentarioInput = z.infer<typeof comentarioInput>;

export interface ComentarioOutput {
  id_comentario: string;
  texto: string;
  criado_em: string;
  papel: 'autor_registro' | 'produtor';
  meu: boolean;
}

export interface ComentariosOutput {
  comentarios: ComentarioOutput[];
}
