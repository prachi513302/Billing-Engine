import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/api-response';
import { ForbiddenError, UnauthorizedError } from '../../utils/app-error';
import type { OfferingRequester, OfferingsService } from './offerings.service';
import { OfferingType, idSchema, listQuerySchema, statusSchema } from './offerings.validator';

/** Identity comes only from the verified token; client-supplied ids are never read. */
function requester(req: Request): OfferingRequester {
  if (!req.auth) {
    throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
  }
  if (!req.auth.businessId) {
    throw new ForbiddenError('No business is linked to this account.', 'BUSINESS_NOT_FOUND');
  }
  return { userId: req.auth.userId, businessId: req.auth.businessId };
}

const offeringId = (req: Request) => idSchema.parse(req.params.id);

export function createOfferingsController(service: OfferingsService, type: OfferingType) {
  return {
    list: async (req: Request, res: Response): Promise<void> => {
      const data = await service.list(requester(req), type, listQuerySchema.parse(req.query));
      sendSuccess(res, 200, 'Offerings retrieved successfully.', data);
    },
    get: async (req: Request, res: Response): Promise<void> => {
      const offering = await service.get(requester(req), type, offeringId(req));
      sendSuccess(res, 200, 'Offering retrieved successfully.', { offering });
    },
    create: async (req: Request, res: Response): Promise<void> => {
      const offering = await service.create(requester(req), type, req.body);
      sendSuccess(res, 201, 'Offering created successfully.', { offering });
    },
    update: async (req: Request, res: Response): Promise<void> => {
      const offering = await service.update(requester(req), type, offeringId(req), req.body);
      sendSuccess(res, 200, 'Offering updated successfully.', { offering });
    },
    setStatus: async (req: Request, res: Response): Promise<void> => {
      const { status } = statusSchema.parse(req.body);
      const offering = await service.setStatus(requester(req), type, offeringId(req), status);
      sendSuccess(res, 200, 'Offering status updated.', { offering });
    },
    remove: async (req: Request, res: Response): Promise<void> => {
      const result = await service.remove(requester(req), type, offeringId(req));
      sendSuccess(
        res,
        200,
        result.outcome === 'DELETED'
          ? 'Offering deleted.'
          : 'Offering archived because it has historical records.',
        result,
      );
    },
    setImage: async (req: Request, res: Response): Promise<void> => {
      const offering = await service.setImage(requester(req), type, offeringId(req), req.file);
      sendSuccess(res, 200, 'Image uploaded.', { offering });
    },
    removeImage: async (req: Request, res: Response): Promise<void> => {
      const offering = await service.removeImage(requester(req), type, offeringId(req));
      sendSuccess(res, 200, 'Image removed.', { offering });
    },
  };
}
