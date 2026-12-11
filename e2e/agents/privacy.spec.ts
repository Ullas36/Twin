import { expect, test } from "@playwright/test";
import { API, WEB, auth, devSignIn, runId, token, watchTraffic } from "./lib";

// Persona: a privacy reviewer. Checks the promises Twin makes: Private mode keeps the task on the
// device, the site runs under a strict CSP, nobody can read anyone else's data, and the API refuses
// anything without a valid token.
test("private mode: the task never leaves the browser", async ({ page }) => {
  const traffic = watchTraffic(page);
  await page.goto(`${WEB}/app/`);
  await expect(page.getByLabel(/Private mode/)).toBeChecked();
  await page.getByLabel("Type anything, even one word.").fill("my secret thesis chapter");
  await page.getByRole("button", { name: "Give me the first step" }).click();
  await expect(page.getByText("Your first step")).toBeVisible();
  const offsite = traffic.urls.filter((u) => !u.startsWith(WEB));
  expect(offsite, "Private mode made no network calls beyond the site itself").toEqual([]);
  expect(traffic.csp).toEqual([]);
});

test("web app ships strict security headers", async ({ request }) => {
  const r = await request.get(`${WEB}/`);
  const h = r.headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["content-security-policy"]).toContain("object-src 'none'");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["strict-transport-security"]).toContain("max-age=");
  expect((await request.get(`${WEB}/.well-known/security.txt`)).status()).toBe(200);
});

test("API: no token, forged token, other users and foreign origins are refused", async ({ request }) => {
  expect((await request.post(`${API}/v1/plan`, { data: { task: "x" } })).status()).toBe(401);
  expect((await request.get(`${API}/v1/progress`, { headers: { authorization: "Bearer not-a-token" } })).status()).toBe(401);
  const forged = (await token("someone")).replace(/\.[^.]+$/, ".AAAA");
  expect((await request.get(`${API}/v1/progress`, { headers: auth(forged) })).status()).toBe(401);

  const a = await devSignIn(request, `Meera ${runId}`);
  const b = await devSignIn(request, `Kabir ${runId}`);
  await request.post(`${API}/v1/sessions`, { headers: auth(a.token), data: { startedAt: Date.now(), focusedMin: 20, stepsDone: 2, kind: "task" } });
  const seenByB = await (await request.get(`${API}/v1/progress`, { headers: auth(b.token) })).json();
  expect(seenByB.sessions, "one user never sees another's sessions").toBe(0);

  const ok = await request.get(`${API}/healthz`, { headers: { origin: WEB } });
  expect(ok.headers()["access-control-allow-origin"]).toBe(WEB);
  const evil = await request.get(`${API}/healthz`, { headers: { origin: "https://evil.example" } });
  expect(evil.headers()["access-control-allow-origin"]).toBeUndefined();

  const bad = await request.post(`${API}/v1/plan`, { headers: auth(a.token), data: { task: "x".repeat(5000) } });
  expect(bad.status(), "oversized input is rejected").toBe(400);
  for (const u of [a, b]) await request.delete(`${API}/v1/me`, { headers: auth(u.token) });
});
