import { describe, it, expect } from "vitest";
import {
  rulePlan, planWithFallback, cleanSteps, parseTicket, ticketSteps, parseICS, nextHardStop, fitSession, shouldWarn,
  reduce, initialSession, secondsLeft, aggregate, daysUntil,
} from "../src/index.js";

describe("planner", () => {
  it("rules pick a developer plan for a ticket", () => expect(rulePlan("PAY-482 checkout fails").steps[0]).toMatch(/Reproduce/));
  it("rejects an empty task", () => expect(() => rulePlan("  ")).toThrow());
  it("uses the first provider that answers", async () => {
    const p = await planWithFallback("write essay", [
      { name: "local-model", plan: async () => { throw new Error("down"); } },
      { name: "cloud-model", plan: async () => ["Open the doc", " ", "Write the title"] },
    ]);
    expect(p).toEqual({ steps: ["Open the doc", "Write the title"], source: "cloud-model" });
  });
  it("falls back to rules on junk or timeout", async () => {
    const p = await planWithFallback("revise physics", [
      { name: "local-model", plan: async () => "nope" as unknown as string[] },
      { name: "cloud-model", plan: (_t, s) => new Promise((_, rej) => s.addEventListener("abort", () => rej(new Error("t")))) },
    ], 20);
    expect(p.source).toBe("rules");
  });
  it("cleanSteps caps at 7", () => expect(cleanSteps(Array(10).fill("x"))).toHaveLength(7));
});

describe("tickets", () => {
  it("parses Jira", () => {
    const t = parseTicket("PAY-482 Checkout fails when coupon is expired");
    expect(t).toMatchObject({ key: "PAY-482", provider: "jira", title: "Checkout fails when coupon is expired" });
    expect(ticketSteps(t)[0]).toBe("Create branch pay-482 and reproduce: Checkout fails when coupon is expired");
  });
  it("parses a GitHub PR link", () => {
    const t = parseTicket("https://github.com/acme/app/pull/12\nAdd dark mode");
    expect(t).toMatchObject({ ref: "acme/app#12", kind: "pull request", title: "Add dark mode" });
  });
});

describe("calendar", () => {
  const now = Date.UTC(2026, 11, 11, 10, 0, 0);
  const ics = "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART:20261211T103000Z\r\nSUMMARY:Physics\r\n  lab\r\nEND:VEVENT\r\n" +
    "BEGIN:VEVENT\r\nDTSTART:20261201T090000Z\r\nSUMMARY:Old\r\nEND:VEVENT\r\nEND:VCALENDAR";
  const ev = parseICS(ics);
  it("unfolds lines and reads UTC", () => expect(ev[1]).toEqual({ start: now + 30 * 60000, summary: "Physics lab", source: "ics" }));
  it("finds the next stop and fits the session", () => {
    const n = nextHardStop(ev, now)!;
    expect(n.summary).toBe("Physics lab");
    expect(fitSession(25, n, now)).toBe(22);
    expect(shouldWarn(n, now)).toBe(false);
    expect(shouldWarn(n, now + 23 * 60000)).toBe(true);
  });
});

describe("session", () => {
  it("counts only focused time", () => {
    let s = reduce(initialSession, { type: "PLAN", task: "t", steps: ["a", "b"], lengthMin: 10 });
    s = reduce(s, { type: "START", at: 0 });
    s = reduce(s, { type: "STEP_DONE", at: 1000 });
    s = reduce(s, { type: "PAUSE", at: 60_000, note: "was about to test" });
    expect(secondsLeft(s, 999_999)).toBe(540);
    s = reduce(s, { type: "RESUME", at: 100_000 });
    expect(secondsLeft(s, 160_000)).toBe(480);
    s = reduce(s, { type: "END", at: 160_000 });
    expect(s).toMatchObject({ phase: "recap", done: ["a"], note: "was about to test", focusedMs: 120_000 });
  });
  it("mock tests cannot be extended or stepped", () => {
    let s = reduce(initialSession, { type: "PLAN", task: "mock", steps: ["x"], lengthMin: 180, mock: true });
    s = reduce(reduce(s, { type: "START", at: 0 }), { type: "EXTEND", minutes: 10 });
    expect(reduce(s, { type: "STEP_DONE", at: 1 }).done).toEqual([]);
    expect(s.lengthMin).toBe(180);
  });
});

describe("privacy", () => {
  it("hides groups under 10 and never outputs user ids", () => {
    const recs = [...Array(12)].map((_, i) => ({ userId: "u" + i, group: "Year 1", value: 3 }))
      .concat([...Array(4)].map((_, i) => ({ userId: "p" + i, group: "PhD", value: 5 })));
    const out = aggregate(recs);
    expect(out).toEqual([{ group: "Year 1", members: 12, value: 3 }, { group: "PhD", hidden: true }]);
    expect(JSON.stringify(out)).not.toMatch(/u\d/);
  });
});

it("days until JEE", () => expect(daysUntil("2027-01-20", new Date("2026-12-11T00:00:00").getTime())).toBe(40));
