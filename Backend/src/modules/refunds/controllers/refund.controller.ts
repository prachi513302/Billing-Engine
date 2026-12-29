import type { Request, Response } from 'express';
import { sendSuccess } from '../../../utils/api-response';
import { UnauthorizedError } from '../../../utils/app-error';
import type { RefundService } from '../services/refund.service';
import {
  approveRefundSchema,
  processRefundSchema,
  refundIdParamSchema,
  refundListQuerySchema,
  rejectRefundSchema,
} from '../validators/refund.validator';

export function createRefundController(service: RefundService) {
  return {
    planOptions: async (_req: Request, res: Response): Promise<void> => {
      const plans = await service.listPlanOptions();
      sendSuccess(res, 200, 'Refund plan options retrieved successfully.', { plans });
    },

    listRefunds: async (req: Request, res: Response): Promise<void> => {
      const query = refundListQuerySchema.parse(req.query);
      const data = await service.listRefunds(query);
      sendSuccess(res, 200, 'Refund requests retrieved successfully.', data);
    },

    getStats: async (req: Request, res: Response): Promise<void> => {
      const query = refundListQuerySchema.parse(req.query);
      const stats = await service.getStats(query);
      sendSuccess(res, 200, 'Refund statistics retrieved successfully.', { stats });
    },

    getRefundById: async (req: Request, res: Response): Promise<void> => {
      const { id } = refundIdParamSchema.parse(req.params);
      const refund = await service.getRefundDetails(id);
      sendSuccess(res, 200, 'Refund details retrieved successfully.', { refund });
    },

    approveRefund: async (req: Request, res: Response): Promise<void> => {
      if (!req.auth) {
        throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
      }
      const { id } = refundIdParamSchema.parse(req.params);
      const input = approveRefundSchema.parse(req.body ?? {});
      const refund = await service.approveRefund(id, input, req.auth);
      sendSuccess(res, 200, 'Refund approved successfully.', { refund });
    },

    rejectRefund: async (req: Request, res: Response): Promise<void> => {
      if (!req.auth) {
        throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
      }
      const { id } = refundIdParamSchema.parse(req.params);
      const input = rejectRefundSchema.parse(req.body ?? {});
      const refund = await service.rejectRefund(id, input, req.auth);
      sendSuccess(res, 200, 'Refund rejected successfully.', { refund });
    },

    processRefund: async (req: Request, res: Response): Promise<void> => {
      if (!req.auth) {
        throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
      }
      const { id } = refundIdParamSchema.parse(req.params);
      const input = processRefundSchema.parse(req.body ?? {});
      const refund = await service.processRefund(id, input, req.auth);
      sendSuccess(res, 200, 'Refund processed successfully.', { refund });
    },
  };
}
