import type { AddressInfo } from "node:net";
import { onTestFinished } from "vitest";
import { createFleetServer } from "../../src/fleetServer.js";
import { MemoryDriverStore } from "../../src/store/memoryDriverStore.js";

interface BackendOptions {
  /** Port 0 means any free port. */
  port?: number;
  driverToken?: string;
  dashboardToken?: string;
}

/** Starts the real backend, so the other apps can be tested against it. */
export async function startBackend(options: BackendOptions = {}) {
  const { port = 0, driverToken = "", dashboardToken = "" } = options;
  const store = new MemoryDriverStore();
  const server = createFleetServer({ store, driverToken, dashboardToken });
  await new Promise<void>((resolve) => server.httpServer.listen(port, "127.0.0.1", resolve));
  const address = server.httpServer.address() as AddressInfo;

  const close = async () => {
    if (server.httpServer.listening) await server.close();
  };
  onTestFinished(close);

  return {
    port: address.port,
    driverUrl: `ws://127.0.0.1:${address.port}/ws/driver`,
    dashboardUrl: `ws://127.0.0.1:${address.port}/ws/dashboard`,
    getDrivers: () => store.getAll(),
    close,
  };
}
