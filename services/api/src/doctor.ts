/**
 * `pnpm --filter @twin/api doctor`: checks the environment before a deploy and prints the
 * exact redirect URIs to paste into each provider's console. Prints no secret values.
 */
import { loadConfig } from "./config.js";
import { providers, enabled } from "./integrations/providers.js";
import { PostgresStore } from "./store/postgres.js";

const ok = (m: string) => console.log("  ✓ " + m);
const bad = (m: string) => { console.log("  ✗ " + m); process.exitCode = 1; };
const info = (m: string) => console.log("  · " + m);

let c;
try { c = loadConfig(); } catch (e) { console.log("Config\n  ✗ " + (e as Error).message); process.exit(1); }

console.log(`Config (${c.NODE_ENV})`);
info(`API public URL: ${c.PUBLIC_URL}`);
info(`Web URL (CORS + redirects): ${c.WEB_URL}`);
if (c.NODE_ENV === "production" && !c.PUBLIC_URL.startsWith("https://")) bad("PUBLIC_URL must be https in production");

console.log("Sign-in");
if (c.JWT_JWKS_URL) {
  try { const r = await fetch(c.JWT_JWKS_URL); r.ok ? ok(`JWKS reachable (${c.JWT_JWKS_URL})`) : bad(`JWKS returned ${r.status}`); }
  catch { bad(`JWKS unreachable: ${c.JWT_JWKS_URL}`); }
} else if (c.JWT_SECRET) {
  c.NODE_ENV === "production" ? info("Using a shared JWT secret (fine for Supabase HS256 projects)") : ok("Dev sign-in enabled at POST /v1/dev/session");
} else bad("Set JWT_JWKS_URL (recommended) or JWT_SECRET");

console.log("Token encryption");
if (!c.TOKEN_KEY) c.NODE_ENV === "production" ? bad("TOKEN_KEY missing") : info("TOKEN_KEY not set: using a dev-only key");
else Buffer.from(c.TOKEN_KEY, "base64").length === 32 ? ok("TOKEN_KEY is 32 bytes") : bad("TOKEN_KEY must decode to 32 bytes (openssl rand -base64 32)");

console.log("Database");
if (!c.DATABASE_URL) info("No DATABASE_URL: in-memory store (dev only)");
else {
  const s = new PostgresStore(c.DATABASE_URL, 1, c.DATABASE_CA_CERT);
  info(c.DATABASE_CA_CERT ? "TLS with certificate verification" : "No DATABASE_CA_CERT: TLS only if the URL asks for it");
  try {
    await s.ping();
    const r = await s.pool.query("SELECT version FROM schema_migrations ORDER BY version");
    ok(`Connected; migrations applied: ${r.rows.map((x) => x.version).join(", ") || "none"}`);
  } catch (e) { bad(`Cannot use database: ${(e as Error).message}`); }
  finally { await s.close(); }
}

console.log("Rate limits");
c.REDIS_URL ? ok("Shared across instances via Redis") : info("No REDIS_URL: per-instance memory (fine for one instance)");

console.log("Planner");
c.ANTHROPIC_API_KEY ? ok(`Cloud planner on (${c.PLANNER_MODEL}); rules are the fallback`) : info("No ANTHROPIC_API_KEY: rules only");

console.log("Integrations (register these redirect URIs exactly)");
for (const p of Object.values(providers(c))) {
  const uri = `${c.PUBLIC_URL}/v1/integrations/${p.id}/callback`;
  if (enabled(p)) ok(`${p.label}: configured. Redirect URI: ${uri}`);
  else if (p.clientId || p.clientSecret) bad(`${p.label}: set both client ID and secret`);
  else info(`${p.label}: off. To turn on, register ${uri}`);
}
