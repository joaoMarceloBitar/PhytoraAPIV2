import type { CulturaOutput } from '../dtos/cultura-plantada.dto';
import { listarCulturas } from '../repositories/cultura.repository';

/** Catálogo fixo de culturas que podem ser plantadas. */
export async function listar(): Promise<CulturaOutput[]> {
  return listarCulturas();
}
