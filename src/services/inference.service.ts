import fs from 'node:fs';

import { pythonWorker } from '../infra/python-worker';
import type { ResultadoInferencia } from '../types/inference.types';

export function classificar(caminhoImagem: string): Promise<ResultadoInferencia> {
  return pythonWorker.inferir(caminhoImagem);
}

export async function inferirImagem(
  caminhoImagem: string,
): Promise<ResultadoInferencia> {
  try {
    return await classificar(caminhoImagem);
  } finally {
    fs.unlink(caminhoImagem, () => {});
  }
}
