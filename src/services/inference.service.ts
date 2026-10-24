import fs from 'node:fs';

import { pythonWorker } from '../infra/python-worker';
import type { ResultadoInferencia } from '../types/inference.types';

/** Roda a CNN sobre uma imagem em disco, sem mexer no arquivo. */
export function classificar(caminhoImagem: string): Promise<ResultadoInferencia> {
  return pythonWorker.inferir(caminhoImagem);
}

/**
 * Roda a inferência sobre uma imagem já salva em disco e descarta o arquivo
 * temporário ao final — tanto em caso de sucesso quanto de erro. É o caminho
 * da Análise Rápida, que não guarda nada.
 */
export async function inferirImagem(
  caminhoImagem: string,
): Promise<ResultadoInferencia> {
  try {
    return await classificar(caminhoImagem);
  } finally {
    fs.unlink(caminhoImagem, () => {});
  }
}
