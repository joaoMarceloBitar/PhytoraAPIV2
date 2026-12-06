import crypto from 'node:crypto';
import fs from 'node:fs';

import { env } from '../config/env';

let versao: string | null = null;

export function versaoDoModelo(): string {
  versao ??= crypto
    .createHash('sha256')
    .update(fs.readFileSync(env.MODEL_PATH))
    .digest('hex')
    .slice(0, 12);
  return versao;
}
