
import type { Request, Response } from 'express';
import type { AuthDatabase } from '../../config/database';
import { createRazorpayRouteService } from './razorpay-route.service';
import { createLinkedAccountSchema } from './razorpay-route.validation';

export function createRazorpayRouteController(db: AuthDatabase) {
  const service = createRazorpayRouteService(db);

  return {
    createLinkedAccount: async (req: Request, res: Response) => {
      const businessId = req.auth?.businessId;

      if (!businessId) {
        return res.status(403).json({
          success: false,
          message: 'Business account authentication is required',
        });
      }

      const validation = createLinkedAccountSchema.safeParse(req.body);

      if (!validation.success) {
        return res.status(400).json({
          success: false,
          message: 'Invalid linked account information',
          errors: validation.error.flatten(),
        });
      }

      const result = await service.createLinkedAccount(
        businessId,
        validation.data,
      );

      return res.status(201).json({
        success: true,
        data: result,
      });
    },

    getLinkedAccountStatus: async (req: Request, res: Response) => {
      const businessId = req.auth?.businessId;

      if (!businessId) {
        return res.status(403).json({
          success: false,
          message: 'Business account authentication is required',
        });
      }

      const business = await db.business.findUnique({
        where: { id: businessId },
      });

      if (!business) {
        return res.status(404).json({
          success: false,
          message: 'Business not found',
        });
      }

      return res.status(200).json({
        success: true,
        data: {
          linkedAccountId: business.razorpayAccountId,
          accountStatus: business.razorpayAccountStatus,
          onboardingStatus: business.razorpayOnboardingStatus,
        },
      });
    },
  };
}
