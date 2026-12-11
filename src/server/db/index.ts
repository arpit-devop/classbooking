import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export type Db = NodePgDatabase<typeof schema>;
/** A transaction handle; services accept either so they compose inside one transaction. */
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export type DbOrTx = Db | Tx;

export function createDb(connectionString: string, max = 5): { db: Db; pool: Pool } {
  const pool = new Pool({
    connectionString,
    max,
    // Hosted databases: encrypted, and the server has to prove who it is.
    ssl: /sslmode=require|neon\.tech|supabase/.test(connectionString) ? true : undefined,
  });
  return { db: drizzle(pool, { schema }), pool };
}

// Reuse one pool across hot reloads in dev and across invocations in a warm serverless instance.
const globalForDb = globalThis as unknown as { __db?: Db };

export function getDb(): Db {
  if (!globalForDb.__db) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set. Add it to .env.local, as described in SUBMISSION.md.");
    globalForDb.__db = createDb(url).db;
  }
  return globalForDb.__db;
}
