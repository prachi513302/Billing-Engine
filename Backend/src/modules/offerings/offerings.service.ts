import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../utils/app-error';
import { removeUploadedFileSafely, saveValidatedImage } from '../settings/utils/upload.utils';
import type { Offering, OfferingsRepository } from './offerings.repository';
import {
  ListQuery,
  OfferingStatus,
  OfferingType,
  offeringSchemas,
} from './offerings.validator';

export interface OfferingRequester {
  userId: string;
  businessId: string;
}

const pgCode = (err: unknown) => (err as { code?: string } | null)?.code;

/** The partial unique index on the name also stops accidental double submissions. */
async function uniqueName<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (err) {
    if (pgCode(err) === '23505') {
      throw new ConflictError(
        'You already have an offering with this name in this section.',
        'OFFERING_NAME_EXISTS',
      );
    }
    throw err;
  }
}

export function createOfferingsService(repository: OfferingsRepository) {
  async function memberRole({ businessId, userId }: OfferingRequester): Promise<string> {
    const role = await repository.findMemberRole(businessId, userId);
    if (!role) {
      throw new ForbiddenError('You are not an active member of this business.', 'NOT_A_MEMBER');
    }
    return role;
  }

  async function requireOwner(who: OfferingRequester): Promise<void> {
    if ((await memberRole(who)) !== 'OWNER') {
      throw new ForbiddenError('Only the business owner can change offerings.', 'OWNER_ONLY');
    }
  }

  const notFound = () => new NotFoundError('Offering not found.', 'OFFERING_NOT_FOUND');

  async function load(who: OfferingRequester, type: OfferingType, id: string): Promise<Offering> {
    const offering = await repository.find(who.businessId, type, id);
    if (!offering) throw notFound();
    return offering;
  }

  async function list(who: OfferingRequester, type: OfferingType, query: ListQuery) {
    const role = await memberRole(who);
    const { total, items, categories } = await repository.list(who.businessId, type, query);
    return {
      items,
      categories,
      canEdit: role === 'OWNER',
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async function get(who: OfferingRequester, type: OfferingType, id: string) {
    await memberRole(who);
    return load(who, type, id);
  }

  async function create(who: OfferingRequester, type: OfferingType, body: unknown) {
    await requireOwner(who);
    const input = offeringSchemas[type].parse(body);
    const id = await uniqueName(() =>
      repository.insert(who.businessId, who.userId, type, input),
    );
    return load(who, type, id);
  }

  /** A partial update is validated as the whole record it would produce. */
  async function update(who: OfferingRequester, type: OfferingType, id: string, body: unknown) {
    await requireOwner(who);
    const changes = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
    const found = await uniqueName(() =>
      repository.update(who.businessId, who.userId, type, id, (current) => {
        if (current.status === 'ARCHIVED') {
          throw new ConflictError('Restore this offering before editing it.', 'OFFERING_ARCHIVED');
        }
        const { trialDurationDays: _fixed, ...existing } = current;
        return offeringSchemas[type].parse({ ...existing, ...changes });
      }),
    );
    if (!found) throw notFound();
    return load(who, type, id);
  }

  async function setStatus(
    who: OfferingRequester,
    type: OfferingType,
    id: string,
    status: OfferingStatus,
  ) {
    await requireOwner(who);
    const found = await uniqueName(() => repository.setStatus(who.businessId, type, id, status));
    if (!found) throw notFound();
    return load(who, type, id);
  }

  /**
   * Deletes permanently, unless a historical record references the offering
   * (a foreign key without ON DELETE CASCADE), in which case it is archived.
   */
  async function remove(who: OfferingRequester, type: OfferingType, id: string) {
    await requireOwner(who);
    const offering = await load(who, type, id);
    try {
      await repository.remove(who.businessId, type, id);
    } catch (err) {
      if (pgCode(err) !== '23503' && pgCode(err) !== '23001') throw err;
      await repository.setStatus(who.businessId, type, id, 'ARCHIVED');
      return { outcome: 'ARCHIVED' as const };
    }
    removeUploadedFileSafely(offering.imageUrl);
    return { outcome: 'DELETED' as const };
  }

  async function setImage(
    who: OfferingRequester,
    type: OfferingType,
    id: string,
    file: Express.Multer.File | undefined,
  ) {
    await requireOwner(who);
    const offering = await load(who, type, id);
    if (!file) throw new BadRequestError('Choose an image to upload.', 'IMAGE_REQUIRED');
    const url = saveValidatedImage(file, 'offerings');
    await repository.setImage(who.businessId, type, id, url);
    removeUploadedFileSafely(offering.imageUrl);
    return load(who, type, id);
  }

  async function removeImage(who: OfferingRequester, type: OfferingType, id: string) {
    await requireOwner(who);
    const offering = await load(who, type, id);
    await repository.setImage(who.businessId, type, id, null);
    removeUploadedFileSafely(offering.imageUrl);
    return load(who, type, id);
  }

  return { list, get, create, update, setStatus, remove, setImage, removeImage };
}

export type OfferingsService = ReturnType<typeof createOfferingsService>;
