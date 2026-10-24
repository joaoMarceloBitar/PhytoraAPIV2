/** Linha da tabela `usuario`. */
export interface Usuario {
  id_user: string;
  nome: string;
  email: string;
  senha_hash: string;
  /** Ligado: os registros da pessoa aparecem para os outros só pelo município. */
  modo_anonimo: boolean;
  criado_em: Date;
}

/** Linha da tabela `sessao` — uma por dispositivo logado. */
export interface Sessao {
  id_sessao: string;
  id_user: string;
  refresh_token_hash: string;
  refresh_token_hash_anterior: string | null;
  device_id: string;
  criado_em: Date;
  expira_em: Date;
}

/** O que o middleware de autenticação injeta em `req.usuario`. */
export interface UsuarioAutenticado {
  id_user: string;
}
