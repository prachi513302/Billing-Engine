import type { PublicPlan } from '@/lib/public-plans-api';

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000/api/v1'
).replace(/\/$/, '');

/**
 * Fetches active plans on the server with `cache: 'no-store'` so SSR output
 * reflects changes made in Admin Plan Management immediately.
 * Returns `undefined` if the backend is temporarily unreachable so the client
 * hook can retry cleanly in the browser.
 */
export async function fetchPublicPlansServer(): Promise<PublicPlan[] | undefined> {
  try {
    const res = await fetch(`${API_BASE_URL}/plans`, {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) return undefined;
    const json = (await res.json()) as {
      success?: boolean;
      data?: { plans?: PublicPlan[] };
    };
    if (!Array.isArray(json.data?.plans)) return undefined;
    return json.data.plans;
  } catch {
    return undefined;
  }
}
