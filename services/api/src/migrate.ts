import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import pg from "pg";

const dir = fileURLToPath(new URL("../migrations/", import.meta.url));
const ca = process.env.DATABASE_CA_CERT?.replace(/\\n/g, "\n");
let connectionString = process.env.DATABASE_URL!;
if (ca) { const u = new URL(connectionString); u.searchParams.delete("sslmode"); connectionString = u.toString(); }
const client = new pg.Client({ connectionString, ssl: ca ? { ca, rejectUnauthorized: true } : undefined });
await client.connect();
await client.query("CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
const done = new Set((await client.query("SELECT version FROM schema_migrations")).rows.map((r) => r.version));
for (const f of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort()) {
  if (done.has(f)) continue;
  await client.query("BEGIN");
  await client.query(await readFile(dir + f, "utf8"));
  await client.query("INSERT INTO schema_migrations (version) VALUES ($1)", [f]);
  await client.query("COMMIT");
  console.log("applied", f);
}
await client.end();
