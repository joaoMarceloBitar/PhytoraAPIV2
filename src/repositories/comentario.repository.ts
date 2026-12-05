import { db } from '../db/knex';
import type { ComentarioLinha, NovoComentario } from '../types/comentario.types';

/** Comentários da ocorrência, do mais antigo para o mais novo. */
export async function listarComentariosDoRegistro(idRegistro: string): Promise<ComentarioLinha[]> {
  const resultado = await db.raw<{ rows: ComentarioLinha[] }>(
    `SELECT co.id_comentario, co.id_user, co.texto, co.criado_em,
            co.id_user = r.id_user AS autor_do_registro
       FROM comentario co
       JOIN registro_doenca r ON r.id_registro = co.id_registro
      WHERE co.id_registro = :idRegistro
      ORDER BY co.criado_em, co.id_comentario`,
    { idRegistro },
  );
  return resultado.rows;
}

/** Grava e devolve o comentário já com o papel calculado. */
export async function criarComentario(dados: NovoComentario): Promise<ComentarioLinha> {
  const resultado = await db.raw<{ rows: ComentarioLinha[] }>(
    `INSERT INTO comentario (id_registro, id_user, texto)
     VALUES (:id_registro, :id_user, :texto)
     RETURNING id_comentario, id_user, texto, criado_em,
               id_user = (SELECT id_user FROM registro_doenca WHERE id_registro = :id_registro)
                 AS autor_do_registro`,
    { ...dados },
  );
  return resultado.rows[0]!;
}

/** Apaga o comentário só se for de `idUser`. Devolve quantos apagou (0 ou 1). */
export async function excluirComentarioDoUsuario(
  idComentario: string,
  idUser: string,
): Promise<number> {
  return db('comentario').where({ id_comentario: idComentario, id_user: idUser }).del();
}
