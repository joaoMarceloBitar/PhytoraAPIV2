import path from 'node:path';

import type { Knex } from 'knex';

import { env } from '../config/env';

const config: Knex.Config = {
  client: 'pg',
  connection: {
    host: env.DB.host,
    port: env.DB.port,
    user: env.DB.user,
    password: env.DB.password,
    database: env.DB.database,
  },
  pool: {
    min: 0,
    max: 10,
  },
  migrations: {
    directory: path.join(__dirname, 'migrations'),
    extension: 'ts',
    tableName: 'knex_migrations',
  },
  seeds: {
    directory: path.join(__dirname, 'seeds'),
    extension: 'ts',
  },
};

export default config;
