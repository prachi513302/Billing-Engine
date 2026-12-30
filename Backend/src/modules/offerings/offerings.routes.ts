import { Router } from 'express';
import type { AuthDatabase } from '../../config/database';
import { asyncHandler } from '../../utils/async-handler';
import {
  authorizeAccountTypes,
  authorizeRoles,
  createAuthenticateMiddleware,
  createRequireActiveBusinessMiddleware,
} from '../auth/middlewares/auth.middleware';
import type { TokenService } from '../auth/services/token.service';
import { createImageUploadMiddleware } from '../settings/utils/upload.utils';
import { createOfferingsController } from './offerings.controller';
import type { OfferingsService } from './offerings.service';
import type { OfferingType } from './offerings.validator';

const SECTIONS: Array<{ path: string; type: OfferingType; hasImage: boolean }> = [
  { path: '/free-trials', type: 'FREE_TRIAL', hasImage: true },
  { path: '/subscription-plans', type: 'SUBSCRIPTION', hasImage: false },
  { path: '/one-time', type: 'ONE_TIME', hasImage: true },
];

export function createOfferingsRouter(
  service: OfferingsService,
  tokenService: TokenService,
  db: AuthDatabase,
): Router {
  const router = Router();
  router.use(
    createAuthenticateMiddleware(tokenService),
    authorizeAccountTypes('BUSINESS'),
    authorizeRoles('BUSINESS_OWNER', 'BUSINESS_MEMBER'),
    createRequireActiveBusinessMiddleware(db),
  );

  for (const { path, type, hasImage } of SECTIONS) {
    const section = Router();
    const controller = createOfferingsController(service, type);
    section.get('/', asyncHandler(controller.list));
    section.post('/', asyncHandler(controller.create));
    section.get('/:id', asyncHandler(controller.get));
    section.patch('/:id', asyncHandler(controller.update));
    section.patch('/:id/status', asyncHandler(controller.setStatus));
    section.delete('/:id', asyncHandler(controller.remove));
    if (hasImage) {
      section.post('/:id/image', createImageUploadMiddleware('image'), asyncHandler(controller.setImage));
      section.delete('/:id/image', asyncHandler(controller.removeImage));
    }
    router.use(path, section);
  }

  return router;
}
