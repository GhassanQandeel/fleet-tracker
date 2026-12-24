import { DEFAULT_DRIVER_TOKEN } from "@fleet/shared";

const MAX_DRIVERS = 100;

export interface Config {
  url: string;
  driverCount: number;
  token: string;
}

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const url = env.BACKEND_WS_URL || "ws://localhost:3000/ws/driver";
  if (!/^wss?:\/\//.test(url) || !URL.canParse(url)) {
    throw new Error(`BACKEND_WS_URL must be a ws:// or wss:// address, got "${url}"`);
  }

  const driverCount = Number(env.DRIVER_COUNT || 5);
  if (!Number.isInteger(driverCount) || driverCount < 1 || driverCount > MAX_DRIVERS) {
    throw new Error(
      `DRIVER_COUNT must be a whole number from 1 to ${MAX_DRIVERS}, got "${env.DRIVER_COUNT}"`,
    );
  }

  return { url, driverCount, token: env.DRIVER_TOKEN || DEFAULT_DRIVER_TOKEN };
}
