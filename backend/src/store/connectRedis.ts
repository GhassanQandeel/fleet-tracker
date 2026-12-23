import { reconnectDelay } from "@fleet/shared";
import { createClient } from "@redis/client";
import type { RedisCommands } from "./redisDriverStore.js";

const CONNECT_TIMEOUT_MS = 5_000;
const COMMAND_TIMEOUT_MS = 3_000;

/** Fails if Redis cannot be reached now. If it gets lost later, it reconnects by itself. */
export async function connectRedis(url: string): Promise<RedisCommands> {
  let connected = false;
  const client = createClient({
    url,
    socket: { reconnectStrategy: (attempts) => connected && reconnectDelay(attempts) },
    // Commands fail quickly when Redis is away. The store tries them again later.
    disableOfflineQueue: true,
    commandOptions: { timeout: COMMAND_TIMEOUT_MS, rejectInFlight: true },
  });

  // The store reports failed commands. Without this listener, a lost connection
  // would stop the process.
  client.on("error", () => {});

  // Redis can accept a connection and then never answer, so waiting needs a limit.
  const timeout = setTimeout(() => client.destroy(), CONNECT_TIMEOUT_MS);
  try {
    await client.connect();
  } catch (cause) {
    throw new Error("Cannot connect to Redis. Check REDIS_URL.", { cause });
  } finally {
    clearTimeout(timeout);
  }
  connected = true;
  return client;
}
