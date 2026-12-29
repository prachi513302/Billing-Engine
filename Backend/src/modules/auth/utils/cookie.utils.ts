import { CookieOptions, Response } from 'express';
import { env, isProduction } from '../../../config/env';
import { parseDurationToMs } from './token.utils';

export const ACCESS_TOKEN_COOKIE = 'billsphere_access_token';
export const REFRESH_TOKEN_COOKIE = 'billsphere_refresh_token';
export const GOOGLE_OAUTH_STATE_COOKIE = 'billsphere_google_oauth_state';

const GOOGLE_STATE_TTL_MS = 10 * 60 * 1000;

function getBaseCookieOptions(): CookieOptions {
  const secure = env.COOKIE_SECURE || isProduction;
  return {
    httpOnly: true,
    secure,
    sameSite: env.COOKIE_SAME_SITE,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
}

export function setAuthCookies(
  res: Response,
  accessToken: string,
  refreshToken: string,
  rememberMe: boolean,
  refreshExpiresAt: Date,
): void {
  const accessMaxAge = parseDurationToMs(env.JWT_ACCESS_EXPIRES_IN);

  res.cookie(ACCESS_TOKEN_COOKIE, accessToken, {
    ...getBaseCookieOptions(),
    path: '/',
    maxAge: accessMaxAge,
  });

  res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, {
    ...getBaseCookieOptions(),
    path: '/api/v1/auth',
    ...(rememberMe ? { maxAge: Math.max(refreshExpiresAt.getTime() - Date.now(), 0) } : {}),
  });
}

export function clearAuthCookies(res: Response): void {
  const base = getBaseCookieOptions();

  res.clearCookie(ACCESS_TOKEN_COOKIE, {
    ...base,
    path: '/',
  });

  res.clearCookie(REFRESH_TOKEN_COOKIE, {
    ...base,
    path: '/api/v1/auth',
  });
}

export function setGoogleStateCookie(res: Response, state: string): void {
  res.cookie(GOOGLE_OAUTH_STATE_COOKIE, state, {
    ...getBaseCookieOptions(),
    path: '/api/v1/auth/google',
    maxAge: GOOGLE_STATE_TTL_MS,
  });
}

export function clearGoogleStateCookie(res: Response): void {
  res.clearCookie(GOOGLE_OAUTH_STATE_COOKIE, {
    ...getBaseCookieOptions(),
    path: '/api/v1/auth/google',
  });
}
