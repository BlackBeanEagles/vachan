import { neon } from "@neondatabase/serverless";
import { AppError } from "./ai";

const schema = [
  "CREATE TABLE IF NOT EXISTS workspaces (owner_id TEXT PRIMARY KEY, state_json TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS review_links (token_hash TEXT PRIMARY KEY, owner_id TEXT NOT NULL, case_id TEXT NOT NULL, case_revision INTEGER NOT NULL, expires_at TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS usage_limits (owner_id TEXT NOT NULL, period TEXT NOT NULL, requests INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(owner_id,period))",
  "CREATE TABLE IF NOT EXISTS vachan_accounts (id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS vachan_sessions (token_hash TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES vachan_accounts(id), expires_at TIMESTAMPTZ NOT NULL)",
  "CREATE INDEX IF NOT EXISTS vachan_sessions_expiration ON vachan_sessions (expires_at)",
];

let client: ReturnType<typeof neon<false, true>> | undefined;
let initialized: Promise<unknown> | undefined;

function database() {
  if (!client) {
    const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL ||
      process.env.DATABASE_URL_UNPOOLED || process.env.POSTGRES_URL_NON_POOLING;
    if (!connectionString) throw new AppError("Workspace storage is unavailable. Try again later.", 503);
    client = neon(connectionString, { fullResults: true });
  }
  return client;
}

export const postgres = {
  prepare(statement: string) {
    // Shared workspace SQL uses D1's placeholders. All statements are trusted constants.
    let index = 0;
    const query = statement.replace(/\?/g, () => `$${++index}`);
    return {
      bind(...params: unknown[]) {
        async function execute() {
          const sql = database();
          initialized ??= sql.transaction([
            sql.query("SELECT pg_advisory_xact_lock(582441760101)"),
            ...schema.map(statement => sql.query(statement)),
          ]).catch(error => {
            initialized = undefined;
            throw error;
          });
          await initialized;
          return sql.query(query, params);
        }
        return {
          async first<T>() { return (await execute()).rows[0] as T | undefined ?? null; },
          async run() { return { meta: { changes: (await execute()).rowCount ?? 0 } }; },
        };
      },
    };
  },
};
