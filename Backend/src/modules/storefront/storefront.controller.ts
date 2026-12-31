import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/api-response';
import { UnauthorizedError } from '../../utils/app-error';
import { setAuthCookies } from '../auth/utils/cookie.utils';
import type { StorefrontService } from './storefront.service';
import {
  contactSubmissionSchema,
  listServicesQuerySchema,
  offeringIdParamSchema,
  slugParamSchema,
  storeCustomerRegisterSchema,
} from './storefront.validator';

function getRequestMeta(req: Request) {
  return {
    userAgent: req.get('user-agent') ?? undefined,
    ipAddress: req.ip ?? req.socket.remoteAddress ?? undefined,
  };
}

export function createStorefrontController(service: StorefrontService) {
  return {
    listCompanies: async (_req: Request, res: Response): Promise<void> => {
      sendSuccess(res, 200, 'Companies retrieved successfully.', await service.listCompanies());
    },

    getHome: async (req: Request, res: Response): Promise<void> => {
      const slug = slugParamSchema.parse(req.params.slug);
      const data = await service.getHome(slug);
      sendSuccess(res, 200, 'Business storefront retrieved successfully.', data);
    },

    listServices: async (req: Request, res: Response): Promise<void> => {
      const slug = slugParamSchema.parse(req.params.slug);
      const query = listServicesQuerySchema.parse(req.query);
      const data = await service.listServices(slug, query);
      sendSuccess(res, 200, 'Products and services retrieved successfully.', data);
    },

    getOfferingDetail: async (req: Request, res: Response): Promise<void> => {
      const slug = slugParamSchema.parse(req.params.slug);
      const offeringId = offeringIdParamSchema.parse(req.params.offeringId);
      const data = await service.getOfferingDetail(slug, offeringId);
      sendSuccess(res, 200, 'Offering details retrieved successfully.', data);
    },

    getPricing: async (req: Request, res: Response): Promise<void> => {
      const slug = slugParamSchema.parse(req.params.slug);
      const data = await service.getPricing(slug);
      sendSuccess(res, 200, 'Pricing plans retrieved successfully.', data);
    },

    submitContact: async (req: Request, res: Response): Promise<void> => {
      const slug = slugParamSchema.parse(req.params.slug);
      const input = contactSubmissionSchema.parse(req.body);
      const data = await service.submitContact(slug, input, getRequestMeta(req));
      sendSuccess(res, 201, 'Your inquiry has been submitted successfully.', data);
    },

    registerCustomer: async (req: Request, res: Response): Promise<void> => {
      const slug = slugParamSchema.parse(req.params.slug);
      const input = storeCustomerRegisterSchema.parse(req.body);
      const { business, session } = await service.registerCustomer(
        slug,
        input,
        getRequestMeta(req),
      );

      setAuthCookies(
        res,
        session.accessToken,
        session.refreshToken,
        session.rememberMe,
        session.refreshExpiresAt,
      );

      sendSuccess(res, 201, 'Customer account created and signed in successfully.', {
        business,
        user: session.user,
        accessToken: session.accessToken,
      });
    },

    startFreeTrial: async (req: Request, res: Response): Promise<void> => {
      if (!req.auth) {
        throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
      }
      const slug = slugParamSchema.parse(req.params.slug);
      const offeringId = offeringIdParamSchema.parse(req.params.offeringId);
      const data = await service.startFreeTrial(slug, offeringId, req.auth);
      sendSuccess(res, 201, 'Your 14-day free trial has been activated!', data);
    },

    listMyTrials: async (req: Request, res: Response): Promise<void> => {
      if (!req.auth) {
        throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
      }
      const slug = slugParamSchema.parse(req.params.slug);
      const data = await service.listMyTrials(slug, req.auth);
      sendSuccess(res, 200, 'Customer trials retrieved successfully.', data);
    },
  };
}
