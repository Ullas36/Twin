import { z } from "zod";

const opt = z.string().optional().transform((v) => (v ? v : undefined));

const Env = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().default(8080),
  PUBLIC_URL: z.string().url().default("http://localhost:8080"),
  WEB_URL: z.string().url().default("http://localhost:3000"),
  /** Extra browser origins allowed by CORS, comma-separated (e.g. the phone app's web build). */
  CORS_ORIGINS: z.string().default("").transform((v) => v.split(",").map((x) => x.trim()).filter(Boolean)),
  DATABASE_URL: opt,
  /** PEM of the database's CA (Supabase: Project Settings > Database > SSL). Enables verified TLS. */
  DATABASE_CA_CERT: opt,
  /** Redis for rate limits shared across instances (Upstash free tier works). */
  REDIS_URL: opt,
  TOKEN_KEY: opt,
  JWT_SECRET: opt,
  JWT_JWKS_URL: opt,
  JWT_ISSUER: opt,
  ANTHROPIC_API_KEY: opt,
  PLANNER_MODEL: z.string().default("claude-haiku-5-5"),
  GOOGLE_CLIENT_ID: opt, GOOGLE_CLIENT_SECRET: opt,
  MICROSOFT_CLIENT_ID: opt, MICROSOFT_CLIENT_SECRET: opt,
  ATLASSIAN_CLIENT_ID: opt, ATLASSIAN_CLIENT_SECRET: opt,
  GITHUB_CLIENT_ID: opt, GITHUB_CLIENT_SECRET: opt,
});

export type Config = z.infer<typeof Env>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const c = Env.parse(env);
  if (c.NODE_ENV === "production") {
    if (!c.DATABASE_URL) throw new Error("DATABASE_URL is required in production");
    if (!c.TOKEN_KEY) throw new Error("TOKEN_KEY is required in production");
    if (!c.JWT_JWKS_URL && (!c.JWT_SECRET || c.JWT_SECRET.startsWith("dev"))) throw new Error("Set JWT_JWKS_URL or a real JWT_SECRET");
  }
  return c;
}
