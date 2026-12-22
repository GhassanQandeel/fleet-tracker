import { loadConfig } from "./config.js";
import { createFleetServer } from "./fleetServer.js";
import { MemoryDriverStore } from "./store/memoryDriverStore.js";

const config = loadConfig(process.env);
const server = createFleetServer({ ...config, store: new MemoryDriverStore() });

server.httpServer.listen(config.port, () => {
  console.log(`Backend listening on port ${config.port}`);
  console.log(`Driver auth: ${config.driverToken ? "on" : "off"}`);
  console.log(`Dashboard auth: ${config.dashboardToken ? "on" : "off"}`);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, async () => {
    console.log(`${signal} received, shutting down`);
    await server.close();
    process.exit(0);
  });
}
