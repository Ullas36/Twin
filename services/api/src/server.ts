import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";
import { MemoryStore } from "./store/memory.js";
import { PostgresStore } from "./store/postgres.js";

const config = loadConfig();
const store = config.DATABASE_URL ? new PostgresStore(config.DATABASE_URL, 10, config.DATABASE_CA_CERT) : new MemoryStore();
const app = await buildApp({ config, store });

// Graceful shutdown: stop taking traffic, drain in-flight requests, close the pool.
for (const sig of ["SIGTERM", "SIGINT"] as const) {
  process.once(sig, async () => {
    app.log.info({ sig }, "shutting down");
    await app.close();
    await store.close();
    process.exit(0);
  });
}

await app.listen({ host: "0.0.0.0", port: config.PORT });
