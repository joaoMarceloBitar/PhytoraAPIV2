import type { ComentarioInput, ComentarioOutput, ComentariosOutput } from '../dtos/comentario.dto';
import { ErroNaoEncontrado } from '../erros';
import {
  criarComentario,
  excluirComentarioDoUsuario,
  listarComentariosDoRegistro,
} from '../repositories/comentario.repository';
import { registroEstaNoMapa } from '../repositories/registro.repository';
import type { ComentarioLinha } from '../types/comentario.types';

const REGISTRO_NAO_ENCONTRADO = 'Ocorrência não encontrada.';

function paraComentarioOutput(linha: ComentarioLinha, idUser: string): ComentarioOutput {
  return {
    id_comentario: linha.id_comentario,
    texto: linha.texto,
    criado_em: linha.criado_em.toISOString(),
    papel: linha.autor_do_registro ? 'autor_registro' : 'produtor',
    meu: linha.id_user === idUser,
  };
}

/**
 * Só há comentários em ocorrências que o mapa mostra. Inconclusivo e
 * anônimo sem município dão 404, como um id que não existe.
 */
async function exigirRegistroNoMapa(idRegistro: string): Promise<void> {
  if (!(await registroEstaNoMapa(idRegistro))) {
    throw new ErroNaoEncontrado(REGISTRO_NAO_ENCONTRADO);
  }
}

export async function listar(idRegistro: string, idUser: string): Promise<ComentariosOutput> {
  await exigirRegistroNoMapa(idRegistro);
  const linhas = await listarComentariosDoRegistro(idRegistro);
  return { comentarios: linhas.map((linha) => paraComentarioOutput(linha, idUser)) };
}

/** Comentar não altera o diagnóstico salvo: só grava o texto. */
export async function comentar(
  idRegistro: string,
  dados: ComentarioInput,
  idUser: string,
): Promise<ComentarioOutput> {
  await exigirRegistroNoMapa(idRegistro);
  const linha = await criarComentario({ id_registro: idRegistro, id_user: idUser, texto: dados.texto });
  return paraComentarioOutput(linha, idUser);
}

/**
 * Cada um exclui só os próprios comentários. O de outra pessoa dá 404, e não
 * 403, para não revelar que existe (como `GET /registros/:id`).
 */
export async function excluir(idComentario: string, idUser: string): Promise<void> {
  const apagados = await excluirComentarioDoUsuario(idComentario, idUser);
  if (apagados === 0) throw new ErroNaoEncontrado('Comentário não encontrado.');
}
