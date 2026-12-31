import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/api-response';
import {
  businessIdParamSchema,
  linkedAccountSchema,
  orderParamSchema,
  pageQuerySchema,
  purchaseOrderSchema,
  routeEnabledSchema,
  subscriptionOrderSchema,
  verifyPaymentSchema,
} from './checkout.validation';
import type { WebhookService } from './checkout.service';
import type { PurchaseCheckoutService } from './purchase-checkout.service';
import type { SubscriptionCheckoutService } from './subscription-checkout.service';

export function createSubscriptionCheckoutController(service: SubscriptionCheckoutService) {
  return {
    createOrder: async (req: Request, res: Response) => {
      const data = await service.createOrder(req.auth!, subscriptionOrderSchema.parse(req.body));
      return sendSuccess(res, 201, 'Checkout started.', data);
    },
    verify: async (req: Request, res: Response) => {
      const data = await service.verify(req.auth!, verifyPaymentSchema.parse(req.body));
      return sendSuccess(res, 200, 'Payment verified.', data);
    },
    status: async (req: Request, res: Response) => {
      const { orderId } = orderParamSchema.parse(req.params);
      const data = await service.status(req.auth!, orderId);
      return sendSuccess(res, 200, 'Payment status.', data);
    },
  };
}

export function createPurchaseCheckoutController(service: PurchaseCheckoutService) {
  const slug = (req: Request) => String(req.params.slug);

  return {
    availability: async (req: Request, res: Response) =>
      sendSuccess(res, 200, 'Checkout availability.', await service.availability(slug(req))),
    createOrder: async (req: Request, res: Response) => {
      const { offeringId } = purchaseOrderSchema.parse(req.body);
      const data = await service.createOrder(req.auth!, slug(req), offeringId);
      return sendSuccess(res, 201, 'Checkout started.', data);
    },
    verify: async (req: Request, res: Response) => {
      const data = await service.verify(req.auth!, slug(req), verifyPaymentSchema.parse(req.body));
      return sendSuccess(res, 200, 'Payment verified.', data);
    },
    status: async (req: Request, res: Response) => {
      const { orderId } = orderParamSchema.parse(req.params);
      return sendSuccess(res, 200, 'Purchase status.', await service.status(req.auth!, slug(req), orderId));
    },
    history: async (req: Request, res: Response) =>
      sendSuccess(res, 200, 'Your purchases.', await service.listForCustomer(req.auth!, slug(req))),
  };
}

export function createBusinessCustomersController(service: PurchaseCheckoutService) {
  return {
    list: async (req: Request, res: Response) => {
      const { page, limit } = pageQuerySchema.parse(req.query);
      return sendSuccess(res, 200, 'Customer purchases.', await service.listForBusiness(req.auth!, page, limit));
    },
  };
}

export function createRouteAccountController(service: PurchaseCheckoutService) {
  const businessId = (req: Request) => businessIdParamSchema.parse(req.params).businessId;

  return {
    get: async (req: Request, res: Response) =>
      sendSuccess(res, 200, 'Route setup.', await service.routeSetup(businessId(req))),
    setLinkedAccount: async (req: Request, res: Response) => {
      const { linkedAccountId } = linkedAccountSchema.parse(req.body);
      const data = await service.setLinkedAccount(businessId(req), linkedAccountId);
      return sendSuccess(res, 200, 'Linked Account saved.', data);
    },
    setEnabled: async (req: Request, res: Response) => {
      const { enabled } = routeEnabledSchema.parse(req.body);
      const data = await service.setRouteEnabled(businessId(req), enabled);
      return sendSuccess(res, 200, enabled ? 'Route enabled.' : 'Route disabled.', data);
    },
  };
}

export function createWebhookController(service: WebhookService) {
  return {
    receive: async (req: Request, res: Response) => {
      await service.receive(
        Buffer.isBuffer(req.body) ? req.body.toString('utf8') : '',
        req.get('x-razorpay-signature') ?? '',
        req.get('x-razorpay-event-id') ?? '',
      );
      return sendSuccess(res, 200, 'Received.', null);
    },
  };
}
