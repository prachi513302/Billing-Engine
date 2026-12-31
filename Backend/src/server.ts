import { createApp } from './app';
import {
  database,
  disconnectDatabase,
  initializeDatabase,
  isPostgresEnabled,
} from './config/database';
import { env } from './config/env';
import { logger } from './config/logger';
import { closeNotificationQueue } from './config/queues/notification.queue';
import {
  connectRedis,
  disconnectRedis,
} from './config/redis';
import { defaultPasswordService } from './modules/auth/services/password.service';
import { closeEmailTransporter } from './services/email.service';
import { startNotificationWorker } from './workers/notification.worker';

async function bootstrapAdmin(): Promise<void> {
  if (!env.SEED_ADMIN_EMAIL || !env.SEED_ADMIN_PASSWORD) {
    logger.info(
      'SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD not set; skipping automatic admin bootstrap',
    );
    return;
  }

  const email = env.SEED_ADMIN_EMAIL.trim().toLowerCase();
  const existing = await database.user.findUnique({ where: { email } });
  if (existing) return;

  const passwordHash = await defaultPasswordService.hash(env.SEED_ADMIN_PASSWORD);
  const now = new Date();

  await database.user.create({
    data: {
      fullName: env.SEED_ADMIN_NAME,
      email,
      phoneNumber: env.SEED_ADMIN_PHONE,
      passwordHash,
      accountType: 'SUPER_ADMIN',
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
      isEmailVerified: true,
      emailVerifiedAt: now,
      acceptedTermsAt: now,
      acceptedPrivacyAt: now,
    },
  });

  logger.info(
    { email, storage: isPostgresEnabled ? 'postgresql' : 'in-memory' },
    'Bootstrapped SUPER_ADMIN account',
  );
}

async function start(): Promise<void> {
  // Scheduled reminders, retries and duplicate protection all depend on BullMQ.
  if (!env.ENABLE_REDIS && env.NODE_ENV !== 'test') {
    throw new Error('ENABLE_REDIS must be "true": reminders and background jobs require Redis.');
  }
  await initializeDatabase();
  await connectRedis();
  if (isPostgresEnabled) {
    logger.info('Connected to PostgreSQL and ensured BillSphere auth tables exist');
  }

  await bootstrapAdmin();

  let embeddedWorkerClose: (() => Promise<void>) | null = null;
  if (env.ENABLE_REDIS && env.EMBED_NOTIFICATION_WORKER) {
    try {
      const started = await startNotificationWorker({
        skipInitDb: true,
        manageProcessSignals: false,
      });
      embeddedWorkerClose = started.close;
      logger.info('Embedded BullMQ notification worker and automatic schedulers started');
    } catch (err) {
      logger.error(
        { error: err instanceof Error ? err.message : String(err) },
        'Failed to start embedded BullMQ notification worker',
      );
    }
  }

  const app = createApp();
  // Express 5 also calls this callback when the server fails to bind.
  const server = app.listen(env.PORT, (error?: Error) => {
    if (error) {
      logger.fatal({ error: error.message, port: env.PORT }, 'API failed to listen');
      process.exit(1);
    }
    logger.info(
      {
        port: env.PORT,
        docs: `http://localhost:${env.PORT}/api/docs`,
        storage: isPostgresEnabled ? 'postgresql' : 'in-memory',
      },
      isPostgresEnabled
        ? `${env.APP_NAME} Authentication API started (PostgreSQL connected)`
        : `${env.APP_NAME} Authentication API started (in-memory mode; DATABASE_URL not set)`,
    );
  });

  async function shutdown(signal: string): Promise<void> {
    logger.info({ signal }, 'Graceful shutdown initiated');
    server.close(async () => {
      await Promise.allSettled([
        embeddedWorkerClose ? embeddedWorkerClose() : Promise.resolve(),
        closeNotificationQueue(),
        closeEmailTransporter(),
        disconnectDatabase(),
        disconnectRedis(),
      ]);
      logger.info('Server closed cleanly');
      process.exit(0);
    });

    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 10_000).unref();
  }

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void start();
