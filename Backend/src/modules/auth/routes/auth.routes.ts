import type { AuthDatabase } from '../../../config/database';
import { Router } from 'express';
import { asyncHandler } from '../../../utils/async-handler';
import { createAuthController } from '../controllers/auth.controller';
import {
  authorizeAccountTypes,
  createAuthenticateMiddleware,
  createRequireActiveBusinessMiddleware,
  requireSameBusiness,
} from '../middlewares/auth.middleware';
import {
  authRateLimiter,
  forgotPasswordRateLimiter,
  loginRateLimiter,
  verifyOtpRateLimiter,
} from '../middlewares/rate-limit.middleware';
import { AuthService } from '../services/auth.service';
import {
  GoogleOAuthService,
  defaultGoogleOAuthService,
} from '../services/google-oauth.service';
import { InvitationService } from '../services/invitation.service';
import { PasswordResetService } from '../services/password-reset.service';

export function createAuthRouter(
  authService: AuthService,
  invitationService: InvitationService,
  googleOAuthService: GoogleOAuthService = defaultGoogleOAuthService,
  db?: AuthDatabase,
  passwordResetService?: PasswordResetService,
): Router {
  const router = Router();
  const controller = createAuthController(
    authService,
    invitationService,
    googleOAuthService,
    passwordResetService,
  );
  const authenticate = createAuthenticateMiddleware(authService.tokenService);
  const requireActiveBusiness = db
    ? createRequireActiveBusinessMiddleware(db)
    : (_req: unknown, _res: unknown, next: () => void) => next();

  // Public auth endpoints
  router.post(
    '/register/business',
    authRateLimiter,
    asyncHandler(controller.registerBusiness),
  );
  router.post(
    '/register/customer',
    authRateLimiter,
    asyncHandler(controller.registerCustomer),
  );
  router.post(
    '/login',
    authRateLimiter,
    loginRateLimiter,
    asyncHandler(controller.login),
  );
  router.get('/google', authRateLimiter, asyncHandler(controller.googleAuthStart));
  router.get('/google/callback', authRateLimiter, asyncHandler(controller.googleAuthCallback));
  router.post('/refresh', authRateLimiter, asyncHandler(controller.refresh));
  router.post('/logout', asyncHandler(controller.logout));

  // Forgot password OTP verification flow
  if (passwordResetService) {
    router.post(
      '/forgot-password',
      forgotPasswordRateLimiter,
      asyncHandler(controller.forgotPassword),
    );
    router.post(
      '/forgot-password/verify-otp',
      verifyOtpRateLimiter,
      asyncHandler(controller.verifyResetOtp),
    );
    router.post(
      '/reset-password',
      authRateLimiter,
      asyncHandler(controller.resetPassword),
    );
  }

  // Public invitation validation (for /register/customer?token=...)
  router.get(
    '/invitations/validate',
    authRateLimiter,
    asyncHandler(controller.validateInvitation),
  );

  // Protected endpoints
  router.get('/me', authenticate, asyncHandler(controller.me));

  // Business-only tenant-scoped invitation endpoints (blocked when business is SUSPENDED)
  router.post(
    '/invitations',
    authenticate,
    authorizeAccountTypes('BUSINESS'),
    requireActiveBusiness,
    asyncHandler(controller.createInvitation),
  );
  router.get(
    '/businesses/:businessId/invitations',
    authenticate,
    authorizeAccountTypes('BUSINESS'),
    requireSameBusiness('businessId'),
    requireActiveBusiness,
    asyncHandler(controller.listBusinessInvitations),
  );

  return router;
}
