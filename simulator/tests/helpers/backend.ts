import type { AddressInfo } from "node:net";
import { onTestFinished } from "vitest";
import { createFleetServer } from "../../../backend/src/fleetServer.js";
import { MemoryDriverStore } from "../../../backend/src/store/memoryDriverStore.js";

/** Starts the real backend. Port 0 means any free port. */
export async function startBackend({ port = 0, driverToken = "" } = {}) {
  const store = new MemoryDriverStore();
  const server = createFleetServer({ store, driverToken, dashboardToken: "" });
  await new Promise<void>((resolve) => server.httpServer.listen(port, "127.0.0.1", resolve));
  const address = server.httpServer.address() as AddressInfo;

  const close = async () => {
    if (server.httpServer.listening) await server.close();
  };
  onTestFinished(close);

  return {
    port: address.port,
    url: `ws://127.0.0.1:${address.port}/ws/driver`,
    getDrivers: () => store.getAll(),
    close,
  };
}
