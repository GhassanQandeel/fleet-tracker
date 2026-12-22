export interface Config {
  port: number;
  /** An empty token means authentication is off for that endpoint. */
  driverToken: string;
  dashboardToken: string;
}

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const port = Number(env.PORT || 3000);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`PORT must be a number from 0 to 65535, got "${env.PORT}"`);
  }
  return {
    port,
    driverToken: env.DRIVER_TOKEN ?? "",
    dashboardToken: env.DASHBOARD_TOKEN ?? "",
  };
}
