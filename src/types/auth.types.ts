export interface Usuario {
  id_user: string;
  nome: string;
  email: string;
  senha_hash: string;
  modo_anonimo: boolean;
  criado_em: Date;
}

export interface Sessao {
  id_sessao: string;
  id_user: string;
  refresh_token_hash: string;
  refresh_token_hash_anterior: string | null;
  device_id: string;
  criado_em: Date;
  expira_em: Date;
}

export interface UsuarioAutenticado {
  id_user: string;
}
