import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema/index";
import { getEnv } from "@/lib/env";

export type Database = PostgresJsDatabase<typeof schema>;
export type DbTransaction = Parameters<
  Parameters<Database["transaction"]>[0]
>[0];
export type DbOrTx = Database | DbTransaction;

let cachedDb: Database | null = null;
let cachedClient: ReturnType<typeof postgres> | null = null;

export function getDb(): Database {
  if (cachedDb) return cachedDb;
  const env = getEnv();
  cachedClient = postgres(env.DATABASE_URL, {
    max: 10,
    idle_timeout: 20,
    connect_timeout: 10,
  });
  cachedDb = drizzle(cachedClient, { schema });
  return cachedDb;
}

export async function closeDb(): Promise<void> {
  if (cachedClient) {
    await cachedClient.end();
    cachedClient = null;
    cachedDb = null;
  }
}
