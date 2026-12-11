import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { SignJWT } from "jose";

export const API = "http://localhost:8080";
export const WEB = "http://localhost:3000";
export const PHONE = "http://localhost:3001";
const SECRET = new TextEncoder().encode("e2e-secret");

/** A token like the identity provider would issue, with org/role claims for campus users. */
export async function token(sub: string, claims: Record<string, unknown> = {}) {
  return new SignJWT(claims).setProtectedHeader({ alg: "HS256" }).setSubject(sub).setIssuedAt().setExpirationTime("10m").sign(SECRET);
}

export const auth = (t: string) => ({ authorization: `Bearer ${t}` });

/** Unique per run so a reused database never mixes runs. */
export const runId = Date.now().toString(36);

export async function devSignIn(request: APIRequestContext, name: string) {
  const r = await request.post(`${API}/v1/dev/session`, { data: { name } });
  expect(r.status()).toBe(200);
  return (await r.json()) as { token: string; userId: string };
}

/** Records every request the page makes, so agents can assert what left the device. */
export function watchTraffic(page: Page) {
  const urls: string[] = [];
  page.on("request", (r) => urls.push(r.url()));
  const csp: string[] = [];
  page.on("console", (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) csp.push(m.text()); });
  return { urls, csp };
}
