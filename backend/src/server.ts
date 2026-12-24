import { DEFAULT_DASHBOARD_TOKEN } from "@fleet/shared";
import { loadConfig } from "./config.js";
import { createFleetServer } from "./fleetServer.js";
import { connectRedis } from "./store/connectRedis.js";
import type { DriverStore } from "./store/driverStore.js";
import { MemoryDriverStore } from "./store/memoryDriverStore.js";
import { RedisDriverStore } from "./store/redisDriverStore.js";

const config = loadConfig(process.env);
const usesDefaultToken = config.dashboardToken === DEFAULT_DASHBOARD_TOKEN;
const store = await openStore(config.redisUrl);
const server = createFleetServer({ ...config, store });

server.httpServer.listen(config.port, () => {
  console.log(`Backend listening on port ${config.port}`);
  console.log(`Driver auth: ${config.driverToken ? "on" : "off"}`);
  console.log(`Dashboard auth: on${usesDefaultToken ? ", with the default token" : ""}`);
  console.log(`Redis: ${config.redisUrl ? "on" : "off, drivers are only in memory"}`);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, async () => {
    console.log(`${signal} received, shutting down`);
    await server.close();
    await store.close();
    process.exit(0);
  });
}

async function openStore(redisUrl: string): Promise<DriverStore> {
  if (!redisUrl) return new MemoryDriverStore();
  return RedisDriverStore.load(await connectRedis(redisUrl));
}
