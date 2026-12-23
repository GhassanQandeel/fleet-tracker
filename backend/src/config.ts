export interface Config {
  port: number;
  /** An empty token means authentication is off for that endpoint. */
  driverToken: string;
  dashboardToken: string;
  /** Empty means drivers are kept only in memory. */
  redisUrl: string;
}

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const port = Number(env.PORT || 3000);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`PORT must be a number from 0 to 65535, got "${env.PORT}"`);
  }

  const redisUrl = env.REDIS_URL ?? "";
  if (redisUrl && !/^rediss?:\/\/./.test(redisUrl)) {
    // The value is not shown, because it can contain a password.
    throw new Error("REDIS_URL must be a redis:// or rediss:// address");
  }

  return {
    port,
    driverToken: env.DRIVER_TOKEN ?? "",
    dashboardToken: env.DASHBOARD_TOKEN ?? "",
    redisUrl,
  };
}
