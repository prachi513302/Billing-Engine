import type { Request, Response } from 'express';
import { sendSuccess } from '../../../utils/api-response';
import type { ReportService } from '../services/report.service';
import {
  reportExportQuerySchema,
  reportQuerySchema,
} from '../validators/report.validator';

function sendExportFile(
  res: Response,
  file: { buffer: Buffer; contentType: string; filename: string },
): void {
  res.setHeader('Content-Type', file.contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
  res.setHeader('Content-Length', String(file.buffer.length));
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(file.buffer);
}

export function createReportController(service: ReportService) {
  return {
    businessOptions: async (_req: Request, res: Response): Promise<void> => {
      const businesses = await service.listBusinessOptions();
      sendSuccess(res, 200, 'Business filter options retrieved successfully.', { businesses });
    },

    sales: async (req: Request, res: Response): Promise<void> => {
      const filters = reportQuerySchema.parse(req.query);
      const report = await service.getSalesReport(filters);
      sendSuccess(res, 200, 'Sales report retrieved successfully.', report);
    },

    exportSales: async (req: Request, res: Response): Promise<void> => {
      const query = reportExportQuerySchema.parse(req.query);
      const file = await service.exportSalesReport(query.format, query);
      sendExportFile(res, file);
    },

    revenue: async (req: Request, res: Response): Promise<void> => {
      const filters = reportQuerySchema.parse(req.query);
      const report = await service.getRevenueReport(filters);
      sendSuccess(res, 200, 'Revenue report retrieved successfully.', report);
    },

    exportRevenue: async (req: Request, res: Response): Promise<void> => {
      const query = reportExportQuerySchema.parse(req.query);
      const file = await service.exportRevenueReport(query.format, query);
      sendExportFile(res, file);
    },

    invoices: async (req: Request, res: Response): Promise<void> => {
      const filters = reportQuerySchema.parse(req.query);
      const report = await service.getInvoiceReport(filters);
      sendSuccess(res, 200, 'Invoice report retrieved successfully.', report);
    },

    exportInvoices: async (req: Request, res: Response): Promise<void> => {
      const query = reportExportQuerySchema.parse(req.query);
      const file = await service.exportInvoiceReport(query.format, query);
      sendExportFile(res, file);
    },

    payments: async (req: Request, res: Response): Promise<void> => {
      const filters = reportQuerySchema.parse(req.query);
      const report = await service.getPaymentReport(filters);
      sendSuccess(res, 200, 'Payment report retrieved successfully.', report);
    },

    exportPayments: async (req: Request, res: Response): Promise<void> => {
      const query = reportExportQuerySchema.parse(req.query);
      const file = await service.exportPaymentReport(query.format, query);
      sendExportFile(res, file);
    },

    subscriptions: async (req: Request, res: Response): Promise<void> => {
      const filters = reportQuerySchema.parse(req.query);
      const report = await service.getSubscriptionReport(filters);
      sendSuccess(res, 200, 'Subscription report retrieved successfully.', report);
    },

    exportSubscriptions: async (req: Request, res: Response): Promise<void> => {
      const query = reportExportQuerySchema.parse(req.query);
      const file = await service.exportSubscriptionReport(query.format, query);
      sendExportFile(res, file);
    },
  };
}
