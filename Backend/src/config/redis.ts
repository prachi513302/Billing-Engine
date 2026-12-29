
import Redis from "ioredis";
import { env } from "./env";
import { logger } from "./logger";

const redis = new Redis(env.REDIS_URL, {
  lazyConnect: true,
  maxRetriesPerRequest: 3,
  retryStrategy(times) {
    return Math.min(times * 500, 5000);
  },
});

redis.on("ready", () => {
  logger.info("Redis connected successfully");
});

redis.on("error", (error) => {
  logger.error({ error: error.message }, "Redis connection error");
});

redis.on("close", () => {
  logger.info("Redis connection closed");
});

export async function connectRedis(): Promise<void> {
  if (!env.ENABLE_REDIS) {
    logger.info("Redis is disabled");
    return;
  }

  if (redis.status === "wait") {
    await redis.connect();
  }

  await redis.ping();
  logger.info("Redis connection verified");
}

export async function disconnectRedis(): Promise<void> {
  if (redis.status === "end") return;

  if (redis.status === "ready") {
    await redis.quit();
  } else {
    redis.disconnect();
  }
}

export default redis;
