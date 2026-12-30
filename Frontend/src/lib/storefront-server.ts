import type {
  StorefrontHomeData,
  StorefrontOfferingDetailData,
  StorefrontPricingData,
  StorefrontServicesData,
} from '@/types/storefront.types';

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000/api/v1'
).replace(/\/$/, '');

export type StorefrontFetchResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; code: string; message: string };

async function fetchStorefrontServer<T>(
  slug: string,
  suffix = '',
): Promise<StorefrontFetchResult<T>> {
  try {
    const res = await fetch(
      `${API_BASE_URL}/store/${encodeURIComponent(slug)}${suffix}`,
      {
        method: 'GET',
        cache: 'no-store',
      },
    );

    const json = (await res.json().catch(() => null)) as {
      success?: boolean;
      code?: string;
      message?: string;
      data?: T;
    } | null;

    if (!res.ok || !json?.data) {
      return {
        ok: false,
        status: res.status,
        code: json?.code ?? (res.status === 404 ? 'BUSINESS_NOT_FOUND' : 'STOREFRONT_ERROR'),
        message:
          json?.message ??
          (res.status === 404
            ? 'This business website could not be found.'
            : 'This business website is currently unavailable.'),
      };
    }

    return { ok: true, data: json.data };
  } catch {
    return {
      ok: false,
      status: 503,
      code: 'BACKEND_UNREACHABLE',
      message: 'Unable to load this business website right now. Please try again shortly.',
    };
  }
}

export function fetchStorefrontHomeServer(slug: string) {
  return fetchStorefrontServer<StorefrontHomeData>(slug, '');
}

export function fetchStorefrontServicesServer(slug: string) {
  return fetchStorefrontServer<StorefrontServicesData>(slug, '/services?limit=50');
}

export function fetchStorefrontPricingServer(slug: string) {
  return fetchStorefrontServer<StorefrontPricingData>(slug, '/pricing');
}

export function fetchStorefrontOfferingServer(slug: string, offeringId: string) {
  return fetchStorefrontServer<StorefrontOfferingDetailData>(
    slug,
    `/services/${encodeURIComponent(offeringId)}`,
  );
}
