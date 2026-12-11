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
      req.principal = { userId: p.sub, orgId: typeof p.org === "string" ? p.org : undefined, role: p.role === "admin" ? "admin" : "student" };
    } catch {
      return reply.code(401).send({ error: "invalid token" });
    }
  };
}

/** Dev helper used by tests and local seed scripts. */
export async function devToken(secret: string, sub: string, extra: Record<string, unknown> = {}) {
  return new SignJWT(extra).setProtectedHeader({ alg: "HS256" }).setSubject(sub).setIssuedAt().setExpirationTime("1h")
    .sign(new TextEncoder().encode(secret));
}
