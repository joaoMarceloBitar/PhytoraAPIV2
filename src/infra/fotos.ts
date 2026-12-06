import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

import { env } from '../config/env';

export const ROTA_FOTOS = '/fotos';

export interface FotoSalva {
  chave: string;
  url: string;
}

export interface ArmazenamentoFotos {
  salvar(caminhoTemporario: string): Promise<FotoSalva>;
  apagar(chave: string): Promise<void>;
}

class ArmazenamentoEmDisco implements ArmazenamentoFotos {
  async salvar(caminhoTemporario: string): Promise<FotoSalva> {
    const agora = new Date();
    const ano = String(agora.getFullYear());
    const mes = String(agora.getMonth() + 1).padStart(2, '0');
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

export function chaveDaUrl(url: string): string {
  return url.slice(ROTA_FOTOS.length + 1);
}
