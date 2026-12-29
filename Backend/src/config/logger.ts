import pino from 'pino';
import { env, isTest } from './env';

export const logger = pino({
  level: isTest ? 'silent' : env.NODE_ENV === 'production' ? 'info' : 'debug',
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      '*.password',
      '*.confirmPassword',
      '*.passwordHash',
      '*.accessToken',
      '*.refreshToken',
      '*.token',
      '*.invitationToken',
      '*.tokenHash',
      'password',
      'confirmPassword',
      'passwordHash',
      'accessToken',
      'refreshToken',
      'token',
      'invitationToken',
    ],
    censor: '[REDACTED]',
  },
  base: {
    service: 'billsphere-backend',
    env: env.NODE_ENV,
  },
});
