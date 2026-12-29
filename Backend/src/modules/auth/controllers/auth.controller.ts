import crypto from 'crypto';
import { Request, Response } from 'express';
import { env } from '../../../config/env';
import { logger } from '../../../config/logger';
import { sendSuccess } from '../../../utils/api-response';
import { ForbiddenError, UnauthorizedError } from '../../../utils/app-error';
import { AuthService } from '../services/auth.service';
import {
  GoogleOAuthService,
  defaultGoogleOAuthService,
} from '../services/google-oauth.service';
import { InvitationService } from '../services/invitation.service';
import { PasswordResetService } from '../services/password-reset.service';
import {
  GOOGLE_OAUTH_STATE_COOKIE,
  REFRESH_TOKEN_COOKIE,
  clearAuthCookies,
  clearGoogleStateCookie,
  setAuthCookies,
  setGoogleStateCookie,
} from '../utils/cookie.utils';
import {
  createInvitationSchema,
  forgotPasswordSchema,
  loginSchema,
  registerBusinessSchema,
  registerCustomerSchema,
  resetPasswordSchema,
  validateInvitationQuerySchema,
  verifyResetOtpSchema,
} from '../validations/auth.validation';

function getRequestMeta(req: Request) {
  return {
    userAgent: req.get('user-agent') ?? undefined,
    ipAddress: req.ip ?? req.socket.remoteAddress ?? undefined,
  };
}

function safeStateEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function buildFrontendRedirect(path: string, params?: Record<string, string>): string {
  const baseUrl = env.FRONTEND_URL.replace(/\/$/, '');
  const url = new URL(`${baseUrl}${path}`);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

export function createAuthController(
  authService: AuthService,
  invitationService: InvitationService,
  googleOAuthService: GoogleOAuthService = defaultGoogleOAuthService,
  passwordResetService?: PasswordResetService,
) {
  return {
    registerBusiness: async (req: Request, res: Response): Promise<void> => {
      const input = registerBusinessSchema.parse(req.body);
      const user = await authService.registerBusiness(input);

      sendSuccess(res, 201, 'Business account created successfully. Please sign in to continue.', {
        user,
      });
    },

    registerCustomer: async (req: Request, res: Response): Promise<void> => {
      const input = registerCustomerSchema.parse(req.body);
      const user = await authService.registerCustomer(input);

      sendSuccess(res, 201, 'Customer account created successfully. Please sign in to continue.', {
        user,
      });
    },

    login: async (req: Request, res: Response): Promise<void> => {
      const input = loginSchema.parse(req.body);
      const session = await authService.login(input, getRequestMeta(req));

      setAuthCookies(
        res,
        session.accessToken,
        session.refreshToken,
        session.rememberMe,
        session.refreshExpiresAt,
      );

      sendSuccess(res, 200, 'Signed in successfully.', {
        user: session.user,
        accessToken: session.accessToken,
      });
    },

    googleAuthStart: async (_req: Request, res: Response): Promise<void> => {
      if (!googleOAuthService.isConfigured()) {
        res.redirect(
          buildFrontendRedirect('/login', { error: 'google_not_configured' }),
        );
        return;
      }

      const state = crypto.randomBytes(32).toString('hex');
      setGoogleStateCookie(res, state);
      const authUrl = googleOAuthService.getAuthorizationUrl(state);
      res.redirect(authUrl);
    },

    googleAuthCallback: async (req: Request, res: Response): Promise<void> => {
      const storedState =
        typeof req.cookies?.[GOOGLE_OAUTH_STATE_COOKIE] === 'string'
          ? req.cookies[GOOGLE_OAUTH_STATE_COOKIE]
          : undefined;
      clearGoogleStateCookie(res);

      const errorParam = typeof req.query.error === 'string' ? req.query.error : undefined;
      if (errorParam) {
        res.redirect(
          buildFrontendRedirect('/login', {
            error: errorParam === 'access_denied' ? 'google_cancelled' : 'google_auth_failed',
          }),
        );
        return;
      }

      const code = typeof req.query.code === 'string' ? req.query.code : undefined;
      const returnedState = typeof req.query.state === 'string' ? req.query.state : undefined;

      if (!code || !returnedState || !storedState || !safeStateEquals(storedState, returnedState)) {
        res.redirect(
          buildFrontendRedirect('/login', { error: 'google_invalid_state' }),
        );
        return;
      }

      try {
        const googleProfile = await googleOAuthService.exchangeCodeForProfile(code);
        const session = await authService.loginWithGoogle(googleProfile, getRequestMeta(req));

        setAuthCookies(
          res,
          session.accessToken,
          session.refreshToken,
          session.rememberMe,
          session.refreshExpiresAt,
        );

        res.redirect(buildFrontendRedirect('/auth/callback'));
      } catch (err) {
        if (err instanceof ForbiddenError && err.code === 'ACCOUNT_DISABLED') {
          res.redirect(buildFrontendRedirect('/login', { error: 'account_disabled' }));
          return;
        }
        if (err instanceof UnauthorizedError && err.code === 'GOOGLE_EMAIL_UNVERIFIED') {
          res.redirect(buildFrontendRedirect('/login', { error: 'google_email_unverified' }));
          return;
        }
        logger.error({ err }, 'Google OAuth callback failed');
        res.redirect(buildFrontendRedirect('/login', { error: 'google_auth_failed' }));
      }
    },

    refresh: async (req: Request, res: Response): Promise<void> => {
      const rawRefreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE];
      const session = await authService.refreshSession(
        typeof rawRefreshToken === 'string' ? rawRefreshToken : undefined,
        getRequestMeta(req),
      );

      setAuthCookies(
        res,
        session.accessToken,
        session.refreshToken,
        session.rememberMe,
        session.refreshExpiresAt,
      );

      sendSuccess(res, 200, 'Session refreshed successfully.', {
        user: session.user,
        accessToken: session.accessToken,
      });
    },

    logout: async (req: Request, res: Response): Promise<void> => {
      const rawRefreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE];
      await authService.logout(typeof rawRefreshToken === 'string' ? rawRefreshToken : undefined);
      clearAuthCookies(res);
      sendSuccess(res, 200, 'Signed out successfully.', null);
    },

    me: async (req: Request, res: Response): Promise<void> => {
      if (!req.auth) {
        throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
      }
      const user = await authService.getCurrentUser(req.auth.userId);
      sendSuccess(res, 200, 'Current user retrieved successfully.', { user });
    },

    validateInvitation: async (req: Request, res: Response): Promise<void> => {
      const query = validateInvitationQuerySchema.parse(req.query);
      const result = await invitationService.validateInvitationToken(query.token);
      sendSuccess(res, 200, 'Invitation is valid.', { invitation: result });
    },

    createInvitation: async (req: Request, res: Response): Promise<void> => {
      if (!req.auth) {
        throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
      }
      const input = createInvitationSchema.parse(req.body);
      const invitation = await invitationService.createInvitation(req.auth, input);
      sendSuccess(res, 201, 'Customer invitation created successfully.', { invitation });
    },

    listBusinessInvitations: async (req: Request, res: Response): Promise<void> => {
      if (!req.auth) {
        throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
      }
      const businessId = String(req.params.businessId);
      const invitations = await invitationService.listBusinessInvitations(req.auth, businessId);
      sendSuccess(res, 200, 'Business invitations retrieved successfully.', { invitations });
    },

    forgotPassword: async (req: Request, res: Response): Promise<void> => {
      if (!passwordResetService) {
        throw new Error('Password reset service is not configured.');
      }
      const input = forgotPasswordSchema.parse(req.body);
      const result = await passwordResetService.requestPasswordResetOtp(input, getRequestMeta(req));
      sendSuccess(
        res,
        200,
        'If an account exists with this email address, a 6-digit verification code has been sent.',
        result,
      );
    },

    verifyResetOtp: async (req: Request, res: Response): Promise<void> => {
      if (!passwordResetService) {
        throw new Error('Password reset service is not configured.');
      }
      const input = verifyResetOtpSchema.parse(req.body);
      const result = await passwordResetService.verifyPasswordResetOtp(input);
      sendSuccess(res, 200, 'Verification code confirmed. You may now set a new password.', result);
    },

    resetPassword: async (req: Request, res: Response): Promise<void> => {
      if (!passwordResetService) {
        throw new Error('Password reset service is not configured.');
      }
      const input = resetPasswordSchema.parse(req.body);
      const result = await passwordResetService.resetPassword(input);
      sendSuccess(
        res,
        200,
        'Password has been reset successfully. Please sign in with your new password.',
        result,
      );
    },
  };
}
