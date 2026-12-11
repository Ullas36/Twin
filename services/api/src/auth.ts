import { createRemoteJWKSet, jwtVerify, SignJWT, type JWTPayload } from "jose";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Config } from "./config.js";

export interface Principal { userId: string; orgId?: string; role: "student" | "admin" }

declare module "fastify" { interface FastifyRequest { principal?: Principal } }

/**
 * Bearer JWT auth. Prod: JWKS from the identity provider (Supabase, Auth0, campus SSO bridge).
 * Dev/test: HS256 shared secret.
 */
export function makeAuth(c: Config) {
  const jwks = c.JWT_JWKS_URL ? createRemoteJWKSet(new URL(c.JWT_JWKS_URL)) : null;
  const secret = c.JWT_SECRET ? new TextEncoder().encode(c.JWT_SECRET) : null;
  async function verify(token: string): Promise<JWTPayload> {
    const opts = c.JWT_ISSUER ? { issuer: c.JWT_ISSUER } : {};
    if (jwks) return (await jwtVerify(token, jwks, opts)).payload;
    if (secret) return (await jwtVerify(token, secret, opts)).payload;
    throw new Error("auth not configured");
  }
  return async function requireUser(req: FastifyRequest, reply: FastifyReply) {
    const h = req.headers.authorization;
    if (!h?.startsWith("Bearer ")) return reply.code(401).send({ error: "missing bearer token" });
    try {
      const p = await verify(h.slice(7));
      if (!p.sub) throw new Error("no sub");
      req.principal = principalFrom(p);
    } catch {
      return reply.code(401).send({ error: "invalid token" });
    }
  };
}

/**
 * Maps token claims to a principal. Supabase puts the claims we control in app_metadata
 * (set server-side only), and its own `role` claim is "authenticated", so it never grants admin.
 */
export function principalFrom(p: JWTPayload): Principal {
  const meta = (p.app_metadata ?? {}) as { org?: unknown; twin_role?: unknown };
  const org = typeof meta.org === "string" ? meta.org : typeof p.org === "string" ? p.org : undefined;
  const role = meta.twin_role === "admin" || p.role === "admin" ? "admin" : "student";
  return { userId: p.sub!, orgId: org, role };
}

/** Dev helper used by tests, local seed scripts and the dev sign-in route. */
export async function devToken(secret: string, sub: string, extra: Record<string, unknown> = {}) {
  return new SignJWT(extra).setProtectedHeader({ alg: "HS256" }).setSubject(sub).setIssuedAt().setExpirationTime("1h")
    .sign(new TextEncoder().encode(secret));
}
