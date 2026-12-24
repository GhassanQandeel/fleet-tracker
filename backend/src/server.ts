import { DEFAULT_DASHBOARD_TOKEN, DEFAULT_DRIVER_TOKEN } from "@fleet/shared";
import { loadConfig } from "./config.js";
import { createFleetServer } from "./fleetServer.js";
import { connectRedis } from "./store/connectRedis.js";
import type { DriverStore } from "./store/driverStore.js";
import { MemoryDriverStore } from "./store/memoryDriverStore.js";
import { RedisDriverStore } from "./store/redisDriverStore.js";

const config = loadConfig(process.env);
const store = await openStore(config.redisUrl);
const server = createFleetServer({ ...config, store });

server.httpServer.listen(config.port, () => {
  console.log(`Backend listening on port ${config.port}`);
  console.log(`Driver token: ${describeToken(config.driverToken, DEFAULT_DRIVER_TOKEN)}`);
  console.log(`Dashboard token: ${describeToken(config.dashboardToken, DEFAULT_DASHBOARD_TOKEN)}`);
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

function describeToken(token: string, defaultToken: string): string {
  return token === defaultToken ? "the public default, set your own for real use" : "your own";
}

async function openStore(redisUrl: string): Promise<DriverStore> {
  if (!redisUrl) return new MemoryDriverStore();
  return RedisDriverStore.load(await connectRedis(redisUrl));
}
