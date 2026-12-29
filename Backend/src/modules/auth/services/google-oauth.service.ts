import { env } from '../../../config/env';
import { ServiceUnavailableError, UnauthorizedError } from '../../../utils/app-error';
import { GoogleProfile } from '../types/auth.types';

const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_ENDPOINT = 'https://openidconnect.googleapis.com/v1/userinfo';

export interface GoogleOAuthService {
  isConfigured(): boolean;
  getAuthorizationUrl(state: string): string;
  exchangeCodeForProfile(code: string): Promise<GoogleProfile>;
}

interface GoogleTokenResponse {
  access_token?: string;
  id_token?: string;
  token_type?: string;
  error?: string;
  error_description?: string;
}

interface GoogleUserInfoResponse {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  given_name?: string;
  picture?: string;
}

export function createGoogleOAuthService(config?: {
  clientId?: string;
  clientSecret?: string;
  callbackUrl?: string;
}): GoogleOAuthService {
  const clientId = (config?.clientId ?? env.GOOGLE_CLIENT_ID ?? '').trim();
  const clientSecret = (config?.clientSecret ?? env.GOOGLE_CLIENT_SECRET ?? '').trim();
  const callbackUrl = (config?.callbackUrl ?? env.GOOGLE_CALLBACK_URL).trim();

  function assertConfigured(): void {
    if (!clientId || !clientSecret) {
      throw new ServiceUnavailableError(
        'Google authentication is not configured on the server.',
        'GOOGLE_NOT_CONFIGURED',
      );
    }
  }

  return {
    isConfigured(): boolean {
      return Boolean(clientId && clientSecret);
    },

    getAuthorizationUrl(state: string): string {
      assertConfigured();

      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: callbackUrl,
        response_type: 'code',
        scope: 'openid email profile',
        state,
        prompt: 'select_account',
        access_type: 'online',
      });

      return `${GOOGLE_AUTH_ENDPOINT}?${params.toString()}`;
    },

    async exchangeCodeForProfile(code: string): Promise<GoogleProfile> {
      assertConfigured();

      const body = new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: callbackUrl,
        grant_type: 'authorization_code',
      });

      const tokenResponse = await fetch(GOOGLE_TOKEN_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
        },
        body: body.toString(),
      });

      if (!tokenResponse.ok) {
        throw new UnauthorizedError(
          'Failed to exchange Google authorization code.',
          'GOOGLE_TOKEN_EXCHANGE_FAILED',
        );
      }

      const tokenData = (await tokenResponse.json()) as GoogleTokenResponse;
      if (!tokenData.access_token) {
        throw new UnauthorizedError(
          'Google did not return a valid access token.',
          'GOOGLE_TOKEN_MISSING',
        );
      }

      const userInfoResponse = await fetch(GOOGLE_USERINFO_ENDPOINT, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          Accept: 'application/json',
        },
      });

      if (!userInfoResponse.ok) {
        throw new UnauthorizedError(
          'Failed to retrieve Google user profile.',
          'GOOGLE_PROFILE_FETCH_FAILED',
        );
      }

      const userInfo = (await userInfoResponse.json()) as GoogleUserInfoResponse;

      if (!userInfo.sub || !userInfo.email) {
        throw new UnauthorizedError(
          'Google account did not provide required profile information.',
          'GOOGLE_PROFILE_INCOMPLETE',
        );
      }

      if (userInfo.email_verified !== true) {
        throw new UnauthorizedError(
          'Your Google email address must be verified to sign in.',
          'GOOGLE_EMAIL_UNVERIFIED',
        );
      }

      const fallbackName = userInfo.email.split('@')[0] || 'Google User';

      return {
        googleId: userInfo.sub,
        email: userInfo.email.trim().toLowerCase(),
        fullName: (userInfo.name ?? userInfo.given_name ?? fallbackName).trim(),
        isEmailVerified: true,
        avatarUrl: userInfo.picture ?? null,
      };
    },
  };
}

export const defaultGoogleOAuthService = createGoogleOAuthService();
