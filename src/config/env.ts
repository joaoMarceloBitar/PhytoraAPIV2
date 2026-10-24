import path from 'node:path';

import dotenv from 'dotenv';
import { z } from 'zod';

// Sobe dois níveis a partir deste arquivo para chegar na raiz do projeto.
// Funciona tanto rodando via tsx (src/config/) quanto compilado (dist/config/),
// porque src/ e dist/ ficam na mesma profundidade.
const PROJECT_ROOT = path.resolve(__dirname, '..', '..');

// Caminho absoluto de propósito: o CLI do knex roda com o diretório de trabalho
// em src/db/, então "dotenv/config" (que procura no cwd) não acharia o arquivo.
dotenv.config({ path: path.join(PROJECT_ROOT, '.env') });

// Variáveis sem default seguro: se faltarem ou forem inválidas, a API não sobe.
const authSchema = z.object({
  JWT_SECRET: z
    .string({ error: 'JWT_SECRET não definido no .env' })
    .min(32, 'JWT_SECRET precisa ter pelo menos 32 caracteres'),
  ACCESS_TOKEN_MINUTOS: z.coerce.number().positive().default(15),
  REFRESH_TOKEN_DIAS: z.coerce.number().int().positive().default(30),
});

const auth = authSchema.safeParse(process.env);

if (!auth.success) {
  console.error('\nERRO: configuração de autenticação inválida no .env:');
  for (const problema of auth.error.issues) {
    console.error(`- ${problema.path.join('.')}: ${problema.message}`);
  }
  process.exit(1);
}

export const env = {
  PROJECT_ROOT,

  PORT: Number(process.env.PORT ?? 3080),
  PYTHON_CMD: process.env.PYTHON_CMD ?? 'python',
  MODEL_PATH:
    process.env.MODEL_PATH ?? path.join(PROJECT_ROOT, 'models_saved', 'model.pth'),

  RUNTIME_DIR: path.join(PROJECT_ROOT, '.runtime'),
  UPLOAD_DIR: path.join(PROJECT_ROOT, '.runtime', 'uploads'),
  // Fotos dos registros, guardadas de vez (as de UPLOAD_DIR são temporárias).
  FOTOS_DIR: process.env.FOTOS_DIR ?? path.join(PROJECT_ROOT, '.runtime', 'fotos'),
  WORKER_SCRIPT: path.join(PROJECT_ROOT, 'python', 'inference_worker.py'),

  // As mesmas variáveis alimentam o docker-compose.yml e a conexão da API.
  DB: {
    host: process.env.POSTGRES_HOST ?? 'localhost',
    port: Number(process.env.POSTGRES_PORT ?? 5432),
    user: process.env.POSTGRES_USER ?? 'phytora',
    password: process.env.POSTGRES_PASSWORD ?? 'phytora',
    database: process.env.POSTGRES_DB ?? 'phytora',
  },

  AUTH: auth.data,

  // Abaixo desta confiança o registro é salvo como inconclusivo: o dono vê,
  // mas fica fora do mapa público e do cálculo de risco.
  REGISTRO_CONFIANCA_MINIMA: Number(process.env.REGISTRO_CONFIANCA_MINIMA ?? 0.6),

  WORKER_STARTUP_TIMEOUT_MS: 30_000,
  INFERENCE_TIMEOUT_MS: 30_000,
  MAX_UPLOAD_BYTES: 8 * 1024 * 1024,
  MIMETYPES_PERMITIDOS: [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/bmp',
  ] as readonly string[],
} as const;
