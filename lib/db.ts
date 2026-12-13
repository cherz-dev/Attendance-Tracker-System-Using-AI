import { Pool } from "pg";

const globalForPg = globalThis as unknown as { pool?: Pool };

export function getPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set");
  }
  if (!globalForPg.pool) {
    globalForPg.pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    });
  }
  return globalForPg.pool;
}

export async function query<T = Record<string, unknown>>(
  text: string,
  params?: unknown[],
) {
  const res = await getPool().query(text, params);
  return res.rows as T[];
}
