import { Queue } from 'bullmq';
import type Redis from 'ioredis';
import { createBullMQConnection } from '../bullmq-redis';
import type { EmailNotificationJobData } from '../../modules/notifications/notification.types';

export const NOTIFICATION_QUEUE_NAME = 'notification-queue';

let queueInstance: Queue<EmailNotificationJobData> | null = null;
let queueConnection: Redis | null = null;

export function getNotificationQueue(): Queue<EmailNotificationJobData> {
  if (!queueInstance) {
    queueConnection = createBullMQConnection();
    queueInstance = new Queue<EmailNotificationJobData>(NOTIFICATION_QUEUE_NAME, {
      connection: queueConnection,
      defaultJobOptions: {
        attempts: 5,
        backoff: {
          type: 'exponential',
          delay: 30_000,
        },
        removeOnComplete: { count: 1000 },
        removeOnFail: 500,
      },
    });
  }
  return queueInstance;
}

export async function closeNotificationQueue(): Promise<void> {
  if (queueInstance) {
    await queueInstance.close();
    queueInstance = null;
  }
  if (queueConnection) {
    await queueConnection.quit().catch(() => {
      queueConnection?.disconnect();
    });
    queueConnection = null;
  }
}
