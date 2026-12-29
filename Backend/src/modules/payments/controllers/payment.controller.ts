import type { Request, Response } from 'express';
import { sendSuccess } from '../../../utils/api-response';
import type { PaymentService } from '../services/payment.service';
import {
  transactionExportQuerySchema,
  transactionIdParamSchema,
  transactionListQuerySchema,
} from '../validators/payment.validator';

export function createPaymentController(service: PaymentService) {
  return {
    planOptions: async (_req: Request, res: Response): Promise<void> => {
      const plans = await service.listPlanOptions();
      sendSuccess(res, 200, 'Subscription plan options retrieved successfully.', { plans });
    },

    listTransactions: async (req: Request, res: Response): Promise<void> => {
      const query = transactionListQuerySchema.parse(req.query);
      const data = await service.listTransactions(query);
      sendSuccess(res, 200, 'Transactions retrieved successfully.', data);
    },

    getStats: async (req: Request, res: Response): Promise<void> => {
      const query = transactionListQuerySchema.parse(req.query);
      const stats = await service.getStats(query);
      sendSuccess(res, 200, 'Transaction statistics retrieved successfully.', { stats });
    },

    getTransactionById: async (req: Request, res: Response): Promise<void> => {
      const { id } = transactionIdParamSchema.parse(req.params);
      const transaction = await service.getTransactionDetails(id);
      sendSuccess(res, 200, 'Transaction details retrieved successfully.', { transaction });
    },

    exportTransactions: async (req: Request, res: Response): Promise<void> => {
      const query = transactionExportQuerySchema.parse(req.query);
      const file = await service.exportTransactions(query);

      res.setHeader('Content-Type', file.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
      res.setHeader('Content-Length', String(file.buffer.length));
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).send(file.buffer);
    },
  };
}
