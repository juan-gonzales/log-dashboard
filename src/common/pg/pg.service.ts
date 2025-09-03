import { Injectable, OnModuleDestroy } from '@nestjs/common';
import PgPool from 'pg-pool';
import { PoolClient, QueryConfig } from 'pg';

@Injectable()
export class PgService implements OnModuleDestroy {
  private pool: PgPool;

  constructor() {
    this.pool = new PgPool({
      connectionString: process.env.DATABASE_URL,
      host: process.env.PGHOST,
      port: process.env.PGPORT ? Number(process.env.PGPORT) : undefined,
      user: process.env.PGUSER,
      password: process.env.PGPASSWORD,
      database: process.env.PGDATABASE,
      max: process.env.PGPOOL_MAX ? Number(process.env.PGPOOL_MAX) : 10,
      min: process.env.PGPOOL_MIN ? Number(process.env.PGPOOL_MIN) : 0,
      idleTimeoutMillis: process.env.PG_IDLE_TIMEOUT_MS
        ? Number(process.env.PG_IDLE_TIMEOUT_MS)
        : 30000,
      connectionTimeoutMillis: process.env.PG_CONN_TIMEOUT_MS
        ? Number(process.env.PG_CONN_TIMEOUT_MS)
        : 5000,
    });

    this.pool.on('connect', (client: PoolClient) => {
      const stmtTimeout = process.env.PG_STATEMENT_TIMEOUT_MS || '8000';
      void client.query(
        `SET application_name = 'log-dashboard'; SET statement_timeout TO ${stmtTimeout};`,
      );
    });
  }

  async query<T>(config: QueryConfig): Promise<T[]> {
    const res = await this.pool.query<T>(config);
    return res.rows as T[];
  }

  async onModuleDestroy() {
    await this.pool.end();
  }
}
