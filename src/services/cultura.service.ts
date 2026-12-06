import type { CulturaOutput } from '../dtos/cultura-plantada.dto';
import { listarCulturas } from '../repositories/cultura.repository';

export async function listar(): Promise<CulturaOutput[]> {
  return listarCulturas();
}
