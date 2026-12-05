import { z } from 'zod';

// --- Input -----------------------------------------------------------------

export const TAMANHO_MAXIMO_COMENTARIO = 500;

/** O `trim` roda antes do `min`: texto só com espaços conta como vazio. */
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

// --- Output ----------------------------------------------------------------

/**
 * Comentário como qualquer usuário logado vê. Nada identifica quem comentou:
 * só o papel em relação à ocorrência e se é de quem está pedindo.
 */
export interface ComentarioOutput {
  id_comentario: string;
  texto: string;
  criado_em: string;
  /** `autor_registro`: quem comentou é quem registrou a ocorrência. */
  papel: 'autor_registro' | 'produtor';
  /** Comentário de quem fez a requisição (o app mostra "Você" e a lixeira). */
  meu: boolean;
}

export interface ComentariosOutput {
  /** Do mais antigo para o mais novo. */
  comentarios: ComentarioOutput[];
}
