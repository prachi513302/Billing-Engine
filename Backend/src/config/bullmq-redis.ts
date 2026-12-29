
import Redis from "ioredis";
import { env } from "./env";
import { logger } from "./logger";

export function createBullMQConnection(): Redis {
  if (!env.ENABLE_REDIS) {
    throw new Error("Redis must be enabled to use BullMQ");
  }

  const connection = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    retryStrategy(times) {
      return Math.min(times * 500, 5000);
    },
  });

  connection.on("ready", () => {
    logger.info("BullMQ Redis connection ready");
  });

  connection.on("error", (error) => {
    logger.error(
      { error: error.message },
      "BullMQ Redis connection error",
    );
  });

  return connection;
}
