/** Linha da tabela `cultura` (catálogo fixo). */
export interface Cultura {
  id_cultura: string;
  nome: string;
}

/** Município já resolvido, como ele aparece junto do terreno. */
export interface MunicipioResumo {
  codigo_ibge: string;
  nome: string;
  uf: string;
}

/**
 * Terreno como o repository devolve: a localização já separada em latitude e
 * longitude e o município já juntado (nulo quando o ponto está fora de todos).
 */
export interface TerrenoLinha {
  id_terreno: string;
  nome: string;
  area_hectares: number | null;
  latitude: number;
  longitude: number;
  criado_em: Date;
  municipio: MunicipioResumo | null;
}

/** Cultura plantada com o nome da cultura. Datas em `AAAA-MM-DD`. */
export interface CulturaPlantadaLinha {
  id_cultura_plantada: string;
  id_terreno: string;
  id_cultura: string;
  cultura_nome: string;
  data_plantio: string;
  safra: string;
  encerrada_em: string | null;
}
