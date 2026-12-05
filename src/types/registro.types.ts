import type { PredicaoTopK } from './inference.types';
import type { MunicipioResumo } from './terreno.types';

export type OrigemLocalizacao = 'gps' | 'terreno';
export type OrigemFoto = 'camera' | 'galeria';

/** Registro como o repository devolve, com cultura, doença e município juntados. */
export interface RegistroLinha {
  id_registro: string;
  id_user: string;
  id_terreno: string;
  id_cultura_plantada: string;
  id_cultura: string;
  cultura_nome: string;
  id_doenca: string | null;
  doenca_nome: string | null;
  classe_modelo: string;
  confianca_inferencia: number;
  inconclusivo: boolean;
  top_predicoes: PredicaoTopK[];
  versao_modelo: string;
  foto_url: string;
  latitude: number;
  longitude: number;
  precisao_gps_m: number | null;
  origem_localizacao: OrigemLocalizacao;
  origem_foto: OrigemFoto;
  municipio: MunicipioResumo | null;
  data_registro: Date;
}

/** O que o service grava; o repository monta o ponto e a data. */
export interface NovoRegistro {
  id_user: string;
  id_terreno: string;
  id_cultura_plantada: string;
  id_doenca: string | null;
  classe_modelo: string;
  confianca_inferencia: number;
  inconclusivo: boolean;
  top_predicoes: PredicaoTopK[];
  versao_modelo: string;
  foto_url: string;
  latitude: number;
  longitude: number;
  precisao_gps_m: number | null;
  origem_localizacao: OrigemLocalizacao;
  origem_foto: OrigemFoto;
  codigo_ibge: string | null;
}

/** Filtro do feed do mapa, já validado. */
export interface FiltroFeed {
  norte: number;
  sul: number;
  leste: number;
  oeste: number;
  dias: number;
  /** Chave do modelo (`doenca.chave_modelo`); ausente = todas. */
  doenca?: string;
  saudaveis: boolean;
}

/** Registro do feed público, com a posição exibida já resolvida no banco. */
export interface RegistroPublicoLinha {
  id_registro: string;
  data_registro: Date;
  confianca_inferencia: number;
  foto_url: string;
  cultura_nome: string;
  doenca_chave: string | null;
  doenca_nome: string | null;
  modo_anonimo: boolean;
  municipio: MunicipioResumo | null;
  /** Posição exibida (exata ou centro do município). */
  latitude: number;
  longitude: number;
  total_comentarios: number;
}

export interface ResumoMunicipioLinha {
  municipio: MunicipioResumo;
  latitude: number;
  longitude: number;
  total: number;
}
