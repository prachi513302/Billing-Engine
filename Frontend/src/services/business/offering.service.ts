import { apiRequest, type RequestOptions } from '@/lib/api-client';
import type {
  Offering,
  OfferingList,
  OfferingListParams,
  OfferingPayload,
  OfferingSection,
  OfferingStatus,
} from '@/types/business/offering.types';

const PAGE_SIZE = 10;
const base = (section: OfferingSection) => `/business/offerings/${section}`;

async function offering(path: string, options: RequestOptions): Promise<Offering> {
  return (await apiRequest<{ offering: Offering }>(path, options)).data.offering;
}

export const offeringService = {
  async list(section: OfferingSection, params: OfferingListParams): Promise<OfferingList> {
    const query = new URLSearchParams({ page: String(params.page), limit: String(PAGE_SIZE) });
    if (params.search) query.set('search', params.search);
    if (params.status) query.set('status', params.status);
    return (await apiRequest<OfferingList>(`${base(section)}?${query}`)).data;
  },
  create: (section: OfferingSection, body: OfferingPayload) =>
    offering(base(section), { method: 'POST', body }),
  update: (section: OfferingSection, id: string, body: OfferingPayload) =>
    offering(`${base(section)}/${id}`, { method: 'PATCH', body }),
  setStatus: (section: OfferingSection, id: string, status: OfferingStatus) =>
    offering(`${base(section)}/${id}/status`, { method: 'PATCH', body: { status } }),
  async remove(section: OfferingSection, id: string): Promise<string> {
    return (await apiRequest(`${base(section)}/${id}`, { method: 'DELETE' })).message;
  },
  uploadImage(section: OfferingSection, id: string, file: File) {
    const body = new FormData();
    body.append('image', file);
    return offering(`${base(section)}/${id}/image`, { method: 'POST', body });
  },
  removeImage: (section: OfferingSection, id: string) =>
    offering(`${base(section)}/${id}/image`, { method: 'DELETE' }),
};

/** Uploads are served by the API's origin, outside the /api/v1 prefix. */
export function offeringImageUrl(path: string): string {
  const api = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000/api/v1';
  return new URL(path, api).toString();
}
