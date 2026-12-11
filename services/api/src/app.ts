import Fastify, { type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import { Redis } from "ioredis";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import client from "prom-client";
import { aggregate, nextHardStop, parseTicket, planWithFallback, ticketSteps, type CalendarEvent, type PlanProvider } from "@twin/core";
import type { Config } from "./config.js";
import { devToken, makeAuth } from "./auth.js";
import { createHash } from "node:crypto";
import { TokenVault } from "./crypto.js";
import type { Provider, Store } from "./store/types.js";
import { providers, enabled } from "./integrations/providers.js";
import { OAuthError, OAuthService, type Fetch } from "./integrations/oauth.js";
import { googleEvents, microsoftEvents } from "./integrations/calendar.js";
import { githubIssue, jiraIssue } from "./integrations/tickets.js";
import { anthropicPlanner } from "./planner.js";

export interface Deps { config: Config; store: Store; fetch?: Fetch; planners?: PlanProvider[] }

const ProviderId = z.enum(["google", "microsoft", "atlassian", "github"]);

export async function buildApp({ config, store, fetch: f = fetch, planners }: Deps): Promise<FastifyInstance> {
  const app = Fastify({
    logger: config.NODE_ENV === "test" ? false : {
      level: config.NODE_ENV === "production" ? "info" : "debug",
      // Never log tokens, codes or task text.
      redact: ["req.headers.authorization", "req.query.code", "req.query.state", "req.body.task"],
    },
    genReqId: (req) => (req.headers["x-request-id"] as string) || randomUUID(),
    trustProxy: true,
    bodyLimit: 64 * 1024,
    connectionTimeout: 15_000,
    requestTimeout: 20_000,
    keepAliveTimeout: 65_000,
  });

  const registry = new client.Registry();
  client.collectDefaultMetrics({ register: registry });
  const httpDur = new client.Histogram({ name: "http_request_duration_seconds", help: "HTTP latency", registers: [registry],
    labelNames: ["route", "method", "status"], buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5] });
  const planSrc = new client.Counter({ name: "twin_plans_total", help: "Plans by source", labelNames: ["source"], registers: [registry] });
  app.addHook("onResponse", async (req, reply) => {
    httpDur.labels(req.routeOptions.url ?? "unknown", req.method, String(reply.statusCode)).observe(reply.elapsedTime / 1000);
  });

  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, { origin: [config.WEB_URL, ...config.CORS_ORIGINS], credentials: false });
  // Per client IP (auth runs after this hook). With REDIS_URL the counters are shared by every instance.
  const redis = config.REDIS_URL ? new Redis(config.REDIS_URL, { connectTimeout: 2000, commandTimeout: 500, maxRetriesPerRequest: 1 }) : undefined;
  if (redis) app.addHook("onClose", async () => { redis.disconnect(); });
  await app.register(rateLimit, { max: 120, timeWindow: "1 minute", redis, skipOnError: true, nameSpace: "twin-rl:" });

  const requireUser = makeAuth(config);
  const vault = new TokenVault(config.TOKEN_KEY);
  const specs = providers(config);
  const oauth = new OAuthService(store, vault, specs, config.PUBLIC_URL, f);
  const cloud = planners ?? (config.ANTHROPIC_API_KEY ? [anthropicPlanner(config.ANTHROPIC_API_KEY, config.PLANNER_MODEL, f)] : []);

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof OAuthError) return reply.code(err.status).send({ error: err.message });
    if (err instanceof z.ZodError) return reply.code(400).send({ error: "invalid input", issues: err.issues });
    if ((err as { statusCode?: number }).statusCode === 429) return reply.code(429).send({ error: "slow down" });
    req.log.error(err);
    return reply.code(500).send({ error: "internal error", requestId: req.id });
  });

  // ---- health & ops -------------------------------------------------------
  app.get("/healthz", async () => ({ ok: true }));
  app.get("/readyz", async (_req, reply) => {
    try { await store.ping(); return { ok: true }; } catch { return reply.code(503).send({ ok: false }); }
  });
  app.get("/metrics", async (_req, reply) => reply.type(registry.contentType).send(await registry.metrics()));

  // ---- dev sign-in (local only) ------------------------------------------
  // Lets the phone and web apps sign in against a local API without a Supabase project.
  // Never registered in production or when a real identity provider (JWKS) is configured.
  if (config.NODE_ENV !== "production" && !config.JWT_JWKS_URL && config.JWT_SECRET) {
    const secret = config.JWT_SECRET;
    app.post("/v1/dev/session", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (req) => {
      const { name } = z.object({ name: z.string().trim().min(1).max(40) }).parse(req.body);
      const userId = "dev-" + createHash("sha256").update(name.toLowerCase()).digest("hex").slice(0, 12);
      return { token: await devToken(secret, userId), userId, expiresIn: 3600 };
    });
  }

  // ---- planning -----------------------------------------------------------
  const PlanBody = z.object({ task: z.string().min(1).max(2000), kind: z.enum(["task", "ticket"]).default("task") });
  app.post("/v1/plan", { preHandler: requireUser, config: { rateLimit: { max: 30, timeWindow: "1 minute" } } }, async (req) => {
    const b = PlanBody.parse(req.body);
    if (b.kind === "ticket") {
      const t = parseTicket(b.task);
      planSrc.labels("rules").inc();
      return { steps: ticketSteps(t), source: "rules", ticket: t };
    }
    const plan = await planWithFallback(b.task, cloud);
    planSrc.labels(plan.source).inc();
    return plan;
  });

  // ---- sessions (sync + progress) ----------------------------------------
  const SessionBody = z.object({
    task: z.string().max(200).optional(), startedAt: z.number().int().positive(), focusedMin: z.number().int().min(0).max(600),
    stepsDone: z.number().int().min(0).max(100), kind: z.enum(["task", "ticket", "jee", "mock"]), group: z.string().max(40).optional(),
  });
  app.post("/v1/sessions", { preHandler: requireUser }, async (req, reply) => {
    const b = SessionBody.parse(req.body);
    const p = req.principal!;
    const rec = { id: randomUUID(), userId: p.userId, orgId: p.orgId, ...b };
    await store.addSession(rec);
    return reply.code(201).send({ id: rec.id });
  });
  app.get("/v1/progress", { preHandler: requireUser }, async (req) => {
    const since = z.coerce.number().default(Date.now() - 7 * 864e5).parse((req.query as { since?: string }).since);
    const s = await store.listSessions(req.principal!.userId, since);
    const days = new Set(s.map((x) => new Date(x.startedAt).toISOString().slice(0, 10)));
    return { sessions: s.length, days: days.size, focusedMin: s.reduce((a, x) => a + x.focusedMin, 0),
      stepsDone: s.reduce((a, x) => a + x.stepsDone, 0), recent: s.slice(0, 20).map(({ userId: _u, orgId: _o, ...rest }) => rest) };
  });

  // ---- data rights (DPDP / GDPR) ------------------------------------------
  app.get("/v1/me/export", { preHandler: requireUser }, async (req) => {
    const u = req.principal!.userId;
    await store.audit({ userId: u, action: "account.export", ip: req.ip });
    return { userId: u, connections: await store.listConnections(u), sessions: await store.listSessions(u, 0) };
  });
  app.delete("/v1/me", { preHandler: requireUser }, async (req, reply) => {
    await store.deleteUser(req.principal!.userId);
    await store.audit({ userId: req.principal!.userId, action: "account.delete", ip: req.ip });
    return reply.code(204).send();
  });

  // ---- integrations --------------------------------------------------------
  app.get("/v1/integrations", { preHandler: requireUser }, async (req) => {
    const connected = new Set(await store.listConnections(req.principal!.userId));
    return Object.values(specs).filter(enabled).map((s) => ({ id: s.id, label: s.label, connected: connected.has(s.id) }));
  });
  app.post("/v1/integrations/:provider/start", { preHandler: requireUser }, async (req) => {
    const p = ProviderId.parse((req.params as { provider: string }).provider);
    const redirect = z.string().url().refine((u) => u.startsWith(config.WEB_URL) || u.startsWith("twin://"), "redirect not allowed")
      .default(`${config.WEB_URL}/settings/integrations`).parse((req.body as { redirect?: string } | undefined)?.redirect);
    return { url: await oauth.start(req.principal!.userId, p, redirect) };
  });
  app.get("/v1/integrations/:provider/callback", async (req, reply) => {
    const p = ProviderId.parse((req.params as { provider: string }).provider);
    const q = z.object({ code: z.string().optional(), state: z.string(), error: z.string().optional() }).parse(req.query);
    if (q.error || !q.code) return reply.code(400).send({ error: q.error ?? "missing code" });
    const { redirect, userId } = await oauth.callback(p, q.code, q.state);
    await store.audit({ userId, action: "integration.connect", target: p, ip: req.ip });
    const u = new URL(redirect); u.searchParams.set("connected", p);
    return reply.redirect(u.toString(), 302);
  });
  app.delete("/v1/integrations/:provider", { preHandler: requireUser }, async (req, reply) => {
    const p = ProviderId.parse((req.params as { provider: string }).provider);
    await store.deleteConnection(req.principal!.userId, p);
    await store.audit({ userId: req.principal!.userId, action: "integration.disconnect", target: p, ip: req.ip });
    return reply.code(204).send();
  });

  app.get("/v1/calendar/next", { preHandler: requireUser }, async (req) => {
    const u = req.principal!.userId, now = Date.now(), to = now + 24 * 3600e3;
    const conns = await store.listConnections(u);
    const events: CalendarEvent[] = [];
    const errors: string[] = [];
    for (const p of ["google", "microsoft"] as const) {
      if (!conns.includes(p)) continue;
      try {
        const { token } = await oauth.accessToken(u, p);
        events.push(...(await (p === "google" ? googleEvents : microsoftEvents)(token, now, to, f)));
      } catch (e) { errors.push(p); req.log.warn({ provider: p, err: (e as Error).message }, "calendar fetch failed"); }
    }
    // Only event start + title go back to the device; nothing is stored server-side.
    return { next: nextHardStop(events, now), events: events.sort((a, b) => a.start - b.start).slice(0, 20), errors };
  });

  app.get("/v1/tickets/:ref", { preHandler: requireUser }, async (req) => {
    const ref = decodeURIComponent((req.params as { ref: string }).ref);
    const u = req.principal!.userId;
    const t = /^[A-Z][A-Z0-9]+-\d+$/.test(ref)
      ? await (async () => { const { token, meta } = await oauth.accessToken(u, "atlassian"); return jiraIssue(token, meta.cloudId!, ref, f); })()
      : await (async () => { const { token } = await oauth.accessToken(u, "github"); return githubIssue(token, ref, f); })();
    return { ticket: t, steps: ticketSteps(t) };
  });

  // ---- campus (group-only) -------------------------------------------------
  app.get("/v1/campus/summary", { preHandler: requireUser }, async (req, reply) => {
    const p = req.principal!;
    if (p.role !== "admin" || !p.orgId) return reply.code(403).send({ error: "campus admins only" });
    await store.audit({ userId: p.userId, action: "campus.summary", target: p.orgId, ip: req.ip });
    const s = await store.orgSessions(p.orgId, Date.now() - 28 * 864e5);
    const active = new Set(s.map((x) => x.userId)).size;
    return {
      weeklyActive: active < 10 ? null : active,
      byGroup: aggregate(s.map((x) => ({ userId: x.userId, group: x.group ?? "Unspecified", value: x.focusedMin }))),
      note: "Groups under 10 students are hidden. No per-student data is available.",
    };
  });

  return app;
}

export type { Provider };
