import { describe, it, expect } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import { MemoryStore } from "../src/store/memory.js";

// Runs when REDIS_URL is set (CI integration job).
const R = process.env.REDIS_URL;

describe.skipIf(!R)("shared rate limits", () => {
  it("counts requests across instances, and fails open when Redis is down", async () => {
    const mk = (url: string) => buildApp({ config: loadConfig({ NODE_ENV: "test", JWT_SECRET: "s", REDIS_URL: url }), store: new MemoryStore() });
    const a = await mk(R!), b = await mk(R!);
    const ip = `198.51.100.${Math.floor(Math.random() * 200)}`;
    const codes: Record<number, number> = {};
    for (let i = 0; i < 130; i++) {
      const r = await (i % 2 ? a : b).inject({ url: "/healthz", remoteAddress: ip });
      codes[r.statusCode] = (codes[r.statusCode] ?? 0) + 1;
    }
    expect(codes).toEqual({ 200: 120, 429: 10 });
    const down = await mk("redis://127.0.0.1:1");
    expect((await down.inject("/healthz")).statusCode).toBe(200);
    await Promise.all([a.close(), b.close(), down.close()]);
  }, 30_000);
});
