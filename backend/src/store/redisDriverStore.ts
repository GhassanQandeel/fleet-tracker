import { parseJson, type DriverState, type DriverTrail } from "@fleet/shared";
import { driverRecordSchema, type DriverRecord } from "./driverRecord.js";
import type { DriverStore } from "./driverStore.js";
import { MemoryDriverStore } from "./memoryDriverStore.js";

const KEY_PREFIX = "fleet:driver:";
const SAVE_EVERY_MS = 1_000;
/** Redis deletes a driver by itself after one day without an update. */
const KEEP_SECONDS = 24 * 60 * 60;

/** The few Redis commands this store needs, so tests can use a simple fake. */
export interface RedisCommands {
  set(
    key: string,
    value: string,
    options: { expiration: { type: "EX"; value: number } },
  ): Promise<unknown>;
  mGet(keys: string[]): Promise<(string | null)[]>;
  scanIterator(options: { MATCH: string }): AsyncIterable<string[]>;
  destroy(): void;
}

/**
 * Keeps a copy of every driver in Redis, so they are still there after a restart.
 * The live map uses only the memory, so it keeps working when Redis does not.
 */
export class RedisDriverStore implements DriverStore {
  /** Drivers that changed since they were last saved. */
  private readonly unsaved = new Set<string>();
  private readonly saveTimer = setInterval(() => void this.save(), SAVE_EVERY_MS);
  private currentSave: Promise<void> | undefined;
  private redisWorks = true;

  private constructor(
    private readonly redis: RedisCommands,
    private readonly memory: MemoryDriverStore,
  ) {}

  /** Starts with the drivers that were saved before. */
  static async load(redis: RedisCommands): Promise<RedisDriverStore> {
    const records = await loadRecords(redis);
    console.log(`Loaded ${records.length} drivers from Redis`);
    return new RedisDriverStore(redis, new MemoryDriverStore(records));
  }

  async saveIfNewer(driver: DriverState): Promise<boolean> {
    const saved = await this.memory.saveIfNewer(driver);
    if (saved) this.unsaved.add(driver.driverId);
    return saved;
  }

  getAll(): Promise<DriverState[]> {
    return this.memory.getAll();
  }

  getTrails(): Promise<DriverTrail[]> {
    return this.memory.getTrails();
  }

  async close(): Promise<void> {
    clearInterval(this.saveTimer);
    await this.currentSave;
    await this.save();
    this.redis.destroy();
  }

  /** Never runs twice at the same time, also when Redis is slow. */
  private save(): Promise<void> {
    this.currentSave ??= this.saveChanges().finally(() => {
      this.currentSave = undefined;
    });
    return this.currentSave;
  }

  /** Stops at the first problem. The drivers that are left are saved next time. */
  private async saveChanges(): Promise<void> {
    try {
      for (const driverId of [...this.unsaved]) await this.saveDriver(driverId);
      if (!this.redisWorks) console.log("Redis works again, all drivers are saved");
      this.redisWorks = true;
    } catch (error) {
      // Logged once, not every second.
      if (this.redisWorks) console.warn(`Redis does not work, drivers are not saved: ${error}`);
      this.redisWorks = false;
    }
  }

  private async saveDriver(driverId: string): Promise<void> {
    // Removed before saving, because the driver can change again meanwhile.
    this.unsaved.delete(driverId);
    try {
      const value = JSON.stringify(this.memory.getRecord(driverId));
      const expiration = { type: "EX", value: KEEP_SECONDS } as const;
      await this.redis.set(KEY_PREFIX + driverId, value, { expiration });
    } catch (error) {
      this.unsaved.add(driverId);
      throw error;
    }
  }
}

async function loadRecords(redis: RedisCommands): Promise<DriverRecord[]> {
  // A scan can return the same key twice, so the keys go into a set.
  const keys = new Set<string>();
  for await (const page of redis.scanIterator({ MATCH: `${KEY_PREFIX}*` })) {
    for (const key of page) keys.add(key);
  }
  if (keys.size === 0) return [];

  const records: DriverRecord[] = [];
  const values = await redis.mGet([...keys]);
  [...keys].forEach((key, index) => {
    const value = values[index];
    if (!value) return; // expired a moment ago
    const record = driverRecordSchema.safeParse(parseJson(value));
    if (record.success) records.push(record.data);
    else console.warn(`Skipped damaged data in Redis: ${key}`);
  });
  return records;
}
