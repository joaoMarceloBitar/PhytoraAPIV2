export interface ComentarioLinha {
  id_comentario: string;
  id_user: string;
  texto: string;
  criado_em: Date;
  autor_do_registro: boolean;
}

export interface NovoComentario {
  id_registro: string;
  id_user: string;
  texto: string;
}
