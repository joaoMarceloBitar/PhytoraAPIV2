import crypto from 'node:crypto';
import fs from 'node:fs';

import { env } from '../config/env';

let versao: string | null = null;

/**
 * Identifica o checkpoint que fez cada diagnóstico: os 12 primeiros caracteres
 * do SHA-256 do arquivo `.pth`. Muda sozinha quando o modelo é trocado, sem
 * depender de alguém lembrar de atualizar um número de versão. Calculada uma
 * vez e guardada.
 */
export function versaoDoModelo(): string {
  versao ??= crypto
    .createHash('sha256')
    .update(fs.readFileSync(env.MODEL_PATH))
    .digest('hex')
    .slice(0, 12);
  return versao;
}
