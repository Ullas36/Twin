import { expect, test } from "@playwright/test";
import { API, WEB, auth, runId, watchTraffic } from "./lib";

// Persona: Arjun, a developer who keeps putting off a bug ticket. Uses the web app on a laptop,
// signs in, lets the AI planner help (Private mode off), works through steps, then uses his data rights.
test("developer: sign in, plan with the API, work the steps, export and delete his data", async ({ page, request }) => {
  const traffic = watchTraffic(page);

  await page.goto(WEB);
  await expect(page.getByRole("heading", { name: /Start the thing/ })).toBeVisible();
  await page.goto(`${WEB}/signin/`);
  await page.getByLabel(/Local development/).fill(`Arjun ${runId}`);
  await page.getByRole("button", { name: "Dev sign-in" }).click();
  await page.waitForURL(/\/app/);

  await page.getByLabel("Type anything, even one word.").fill("fix the login redirect bug");
  await page.getByRole("button", { name: "15 min" }).click();
  await page.getByLabel(/Private mode/).uncheck();
  const planCall = page.waitForResponse((r) => r.url() === `${API}/v1/plan` && r.request().method() === "POST");
  await page.getByRole("button", { name: "Give me the first step" }).click();
  expect((await planCall).status()).toBe(200);

  await expect(page.getByText("Your first step")).toBeVisible();
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("timer")).toHaveText(/1[45]:\d\d/);
  await page.getByRole("button", { name: "Done, next step" }).click();
  await page.getByRole("button", { name: "Hold on" }).click();
  await expect(page.getByText("Paused")).toBeVisible();
  await page.getByRole("button", { name: "Resume" }).click();
  await page.getByRole("button", { name: "Wrap up" }).click();
  await expect(page.getByRole("heading", { name: "You showed up." })).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(1);

  // Sync the session the way the desktop app does, then check progress, export and delete.
  const tok = await page.evaluate(() => JSON.parse(sessionStorage.getItem("twin.auth.v1")!).accessToken as string);
  const h = auth(tok);
  expect((await request.post(`${API}/v1/sessions`, { headers: h, data: { task: "login bug", startedAt: Date.now() - 9e5, focusedMin: 15, stepsDone: 1, kind: "ticket" } })).status()).toBe(201);
  const ticket = await request.post(`${API}/v1/plan`, { headers: h, data: { task: "PROJ-12 Fix login redirect", kind: "ticket" } });
  expect((await ticket.json()).ticket.key).toBe("PROJ-12");
  const prog = await (await request.get(`${API}/v1/progress`, { headers: h })).json();
  expect(prog).toMatchObject({ sessions: 1, focusedMin: 15, stepsDone: 1 });
  const exp = await (await request.get(`${API}/v1/me/export`, { headers: h })).json();
  expect(exp.sessions).toHaveLength(1);
  expect((await request.delete(`${API}/v1/me`, { headers: h })).status()).toBe(204);
  expect((await (await request.get(`${API}/v1/progress`, { headers: h })).json()).sessions).toBe(0);

  expect(traffic.csp, "no Content Security Policy violations").toEqual([]);
});
