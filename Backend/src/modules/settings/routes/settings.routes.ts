import { Router } from 'express';
import { asyncHandler } from '../../../utils/async-handler';
import {
  authorizeAccountTypes,
  authorizeRoles,
  createAuthenticateMiddleware,
} from '../../auth/middlewares/auth.middleware';
import { loginRateLimiter } from '../../auth/middlewares/rate-limit.middleware';
import type { TokenService } from '../../auth/services/token.service';
import { createSettingsController } from '../controllers/settings.controller';
import type { SettingsService } from '../services/settings.service';
import { createImageUploadMiddleware } from '../utils/upload.utils';

export function createSettingsRouter(
  service: SettingsService,
  tokenService: TokenService,
): Router {
  const router = Router();
  const controller = createSettingsController(service);
  const authenticate = createAuthenticateMiddleware(tokenService);

  // Strictly SUPER_ADMIN only
  router.use(authenticate, authorizeAccountTypes('SUPER_ADMIN'), authorizeRoles('SUPER_ADMIN'));

  router.get('/profile', asyncHandler(controller.getProfile));
  router.put(
    '/profile',
    createImageUploadMiddleware('profilePhoto'),
    asyncHandler(controller.updateProfile),
  );

  router.put('/change-password', loginRateLimiter, asyncHandler(controller.changePassword));

  return router;
}
