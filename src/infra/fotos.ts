import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

import { env } from '../config/env';

/** Rota pública em que as fotos são servidas (ver app.ts). */
export const ROTA_FOTOS = '/fotos';

export interface FotoSalva {
  /** Caminho relativo à pasta de fotos; é o que se usa para apagar. */
  chave: string;
  /** URL pública, relativa ao endereço da API (ex: /fotos/2026/10/<uuid>.jpg). */
  url: string;
}

/**
 * Onde as fotos dos registros ficam guardadas. Hoje é o disco do servidor;
 * trocar por S3/R2 é escrever outra implementação desta interface.
 */
export interface ArmazenamentoFotos {
  /** Move o arquivo temporário do upload para o armazenamento definitivo. */
  salvar(caminhoTemporario: string): Promise<FotoSalva>;
  apagar(chave: string): Promise<void>;
}

class ArmazenamentoEmDisco implements ArmazenamentoFotos {
  async salvar(caminhoTemporario: string): Promise<FotoSalva> {
    const agora = new Date();
    const ano = String(agora.getFullYear());
    const mes = String(agora.getMonth() + 1).padStart(2, '0');
    // Nome aleatório: a URL é pública, e um nome previsível deixaria listar
    // as fotos de todo mundo.
    const nome = `${crypto.randomUUID()}${path.extname(caminhoTemporario).toLowerCase() || '.jpg'}`;

    const pasta = path.join(env.FOTOS_DIR, ano, mes);
    await fs.mkdir(pasta, { recursive: true });
    await mover(caminhoTemporario, path.join(pasta, nome));

    const chave = `${ano}/${mes}/${nome}`;
    return { chave, url: `${ROTA_FOTOS}/${chave}` };
  }

  async apagar(chave: string): Promise<void> {
    await fs.rm(path.join(env.FOTOS_DIR, chave), { force: true });
  }
}

/** `rename` falha entre discos diferentes (FOTOS_DIR pode estar em outro). */
async function mover(origem: string, destino: string): Promise<void> {
  try {
    await fs.rename(origem, destino);
  } catch (erro) {
    if ((erro as NodeJS.ErrnoException).code !== 'EXDEV') throw erro;
    await fs.copyFile(origem, destino);
    await fs.rm(origem, { force: true });
  }
}

export const armazenamentoFotos: ArmazenamentoFotos = new ArmazenamentoEmDisco();

/** Chave a partir da URL guardada no registro (para apagar a foto). */
export function chaveDaUrl(url: string): string {
  return url.slice(ROTA_FOTOS.length + 1);
}
