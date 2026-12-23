import type { RedisCommands } from "../../src/store/redisDriverStore.js";

/** Behaves like Redis for the few commands the store needs. */
export class FakeRedis implements RedisCommands {
  readonly values = new Map<string, string>();
  readonly expirations = new Map<string, number>();
  /** Set this to make every command fail, as when Redis is away. */
  broken = false;
  /** Set this to make saving wait, as when Redis is slow. */
  delay: Promise<void> | undefined;
  setCalls = 0;
  destroyed = false;

  async set(...[key, value, options]: Parameters<RedisCommands["set"]>): Promise<string> {
    this.setCalls += 1;
    await this.delay;
    if (this.broken) throw new Error("Redis is away");
    this.values.set(key, value);
    this.expirations.set(key, options.expiration.value);
    return "OK";
  }

  async mGet(keys: string[]): Promise<(string | null)[]> {
    return keys.map((key) => this.values.get(key) ?? null);
  }

  /** Like the real one, this can also give an empty page or the same key twice. */
  async *scanIterator({ MATCH }: { MATCH: string }): AsyncGenerator<string[]> {
    const prefix = MATCH.replace(/\*$/, "");
    const keys = [...this.values.keys()].filter((key) => key.startsWith(prefix));
    yield [];
    yield keys;
    yield keys.slice(0, 1);
  }

  destroy(): void {
    this.destroyed = true;
  }

  /** What is saved for one driver, already parsed. */
  saved(driverId: string): unknown {
    const value = this.values.get(`fleet:driver:${driverId}`);
    return value && JSON.parse(value);
  }
}
