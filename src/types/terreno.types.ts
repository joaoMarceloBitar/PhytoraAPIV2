export interface Cultura {
  id_cultura: string;
  nome: string;
}

export interface MunicipioResumo {
  codigo_ibge: string;
  nome: string;
  uf: string;
}

export interface TerrenoLinha {
  id_terreno: string;
  nome: string;
  area_hectares: number | null;
  latitude: number;
  longitude: number;
  criado_em: Date;
  municipio: MunicipioResumo | null;
}

export interface CulturaPlantadaLinha {
  id_cultura_plantada: string;
  id_terreno: string;
  id_cultura: string;
  cultura_nome: string;
  data_plantio: string;
  safra: string;
  encerrada_em: string | null;
}
