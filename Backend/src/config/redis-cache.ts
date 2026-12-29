
import redis from "./redis";
import { env } from "./env";
import { logger } from "./logger";

export async function getCache<T>(key: string): Promise<T | null> {
  if (!env.ENABLE_REDIS || redis.status !== "ready") {
    return null;
  }

  try {
    const value = await redis.get(key);

    if (!value) return null;

    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

export async function setCache(
  key: string,
  data: unknown,
  ttlSeconds = 300
): Promise<void> {
  if (!env.ENABLE_REDIS || redis.status !== "ready") return;

  try {
    await redis.set(key, JSON.stringify(data), "EX", ttlSeconds);
  } catch {
    // Cache failure should not break the main application.
  }
}

export async function deleteCache(key: string): Promise<void> {
  if (!env.ENABLE_REDIS || redis.status !== "ready") return;

  try {
    await redis.del(key);
  } catch (error) {
    logger.warn(
      { key, error: error instanceof Error ? error.message : String(error) },
      "Redis cache deletion failed"
    );
  }
}

/**
 * Deletes all Redis keys matching a glob pattern using non-blocking SCAN + DEL.
 * Avoids the blocking KEYS command in production.
 */
export async function deleteCacheByPattern(pattern: string): Promise<number> {
  if (!env.ENABLE_REDIS || redis.status !== "ready") return 0;

  let deletedCount = 0;

  try {
    let cursor = "0";
    do {
      const [nextCursor, keys] = await redis.scan(
        cursor,
        "MATCH",
        pattern,
        "COUNT",
        100
      );
      cursor = nextCursor;

      if (keys.length > 0) {
        deletedCount += await redis.del(...keys);
      }
    } while (cursor !== "0");
  } catch (error) {
    logger.warn(
      { pattern, error: error instanceof Error ? error.message : String(error) },
      "Redis cache pattern invalidation failed"
    );
  }

  return deletedCount;
}
