import { expect, test } from "@playwright/test";
import { API, auth, runId, token } from "./lib";

// Persona: Dr. Rao, who runs a campus pilot. She sees group totals only. Groups under 10 students
// stay hidden, students can't open the dashboard, and nothing in it points to one person.
test("campus admin: group totals only, small groups hidden", async ({ request }) => {
  const org = `iit-${runId}`;
  const log = async (i: number, group: string) => {
    const t = await token(`student-${runId}-${group}-${i}`, { org });
    const r = await request.post(`${API}/v1/sessions`, { headers: auth(t), data: { startedAt: Date.now() - 36e5, focusedMin: 25, stepsDone: 2, kind: "jee", group } });
    expect(r.status()).toBe(201);
  };
  for (let i = 0; i < 11; i++) await log(i, "Physics 1st yr");
  for (let i = 0; i < 3; i++) await log(i, "Tiny elective");

  const student = await token(`student-${runId}-x`, { org });
  expect((await request.get(`${API}/v1/campus/summary`, { headers: auth(student) })).status()).toBe(403);
  const otherAdmin = await token(`admin-other-${runId}`, { org: "another-uni", role: "admin" });
  const other = await (await request.get(`${API}/v1/campus/summary`, { headers: auth(otherAdmin) })).json();
  expect(other.weeklyActive, "another university sees none of this campus").toBeNull();

  const admin = await token(`admin-${runId}`, { org, role: "admin" });
  const r = await request.get(`${API}/v1/campus/summary`, { headers: auth(admin) });
  expect(r.status()).toBe(200);
  const body = await r.json();
  expect(body.weeklyActive).toBe(14);
  const text = JSON.stringify(body);
  expect(body.byGroup).toContainEqual({ group: "Physics 1st yr", members: 11, value: 25 });
  expect(body.byGroup, "groups under 10 show no numbers at all").toContainEqual({ group: "Tiny elective", hidden: true });
  expect(text, "no student ids in the dashboard").not.toContain("student-");
});
