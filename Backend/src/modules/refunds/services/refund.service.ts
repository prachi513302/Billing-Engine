import {
  AppError,
  BadRequestError,
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
} from '../../../utils/app-error';
import type { AuthenticatedContext } from '../../auth/types/auth.types';
import { invalidatePaymentDashboardCache } from '../../admin-dashboard/admin-dashboard.cache';
import { notifyRefundEvent } from '../../notifications/notification-events.service';
import type {
  RefundDetailsDto,
  RefundListResponseDto,
  RefundPlanOptionDto,
  RefundRepository,
  RefundStatsDto,
} from '../repositories/refund.repository';
import {
  type RefundGatewayAdapter,
  createUnconfiguredRefundGateway,
} from '../utils/refund-gateway.adapter';
import type {
  ApproveRefundInput,
  ProcessRefundInput,
  RefundListQuery,
  RejectRefundInput,
} from '../validators/refund.validator';

export function createRefundService(
  repository: RefundRepository,
  gateway: RefundGatewayAdapter = createUnconfiguredRefundGateway(),
) {
  async function listPlanOptions(): Promise<RefundPlanOptionDto[]> {
    return repository.listPlanOptions();
  }

  async function getStats(query: Partial<RefundListQuery>): Promise<RefundStatsDto> {
    return repository.getStats(query);
  }

  async function listRefunds(query: RefundListQuery): Promise<RefundListResponseDto> {
    return repository.listRefunds(query);
  }

  async function getRefundDetails(id: string): Promise<RefundDetailsDto> {
    const refund = await repository.getRefundById(id);
    if (!refund) {
      throw new NotFoundError('Refund request not found.', 'REFUND_NOT_FOUND');
    }
    return refund;
  }

  async function approveRefund(
    id: string,
    input: ApproveRefundInput,
    actor: AuthenticatedContext,
  ): Promise<RefundDetailsDto> {
    await repository.withTransaction(async (client) => {
      const ctx = await repository.lockRefundForUpdate(client, id);
      if (!ctx) {
        throw new NotFoundError('Refund request not found.', 'REFUND_NOT_FOUND');
      }

      if (ctx.refund.status !== 'REQUESTED') {
        throw new ConflictError(
          `Only REQUESTED refunds can be approved (current status: ${ctx.refund.status}).`,
          'INVALID_REFUND_STATE',
        );
      }

      if (ctx.payment.status !== 'SUCCESS') {
        throw new BadRequestError(
          'Only verified SUCCESS payments are eligible for refund.',
          'PAYMENT_NOT_REFUNDABLE',
        );
      }

      const remaining =
        ctx.payment.amount - ctx.completedRefundedTotal - ctx.inFlightProcessingTotal;
      if (ctx.refund.requestedAmount > remaining + 0.001) {
        throw new BadRequestError(
          `Requested refund exceeds the remaining refundable balance (${remaining.toFixed(2)} ${ctx.refund.currency}).`,
          'REFUND_EXCEEDS_BALANCE',
        );
      }

      await repository.markApproved(client, {
        refundId: id,
        adminRemarks: input.adminRemarks,
        actorUserId: actor.userId,
        actorEmail: actor.email,
      });

      await repository.writeAuditLog(client, {
        actorUserId: actor.userId,
        actorEmail: actor.email,
        refundId: id,
        action: 'REFUND_APPROVED',
        description: `Refund ${ctx.refund.refundNumber} approved for ${ctx.refund.requestedAmount.toFixed(2)} ${ctx.refund.currency}.`,
        reason: input.adminRemarks ?? null,
        metadata: {
          paymentId: ctx.payment.id,
          transactionId: ctx.payment.transactionId,
          requestedAmount: ctx.refund.requestedAmount,
        },
      });
    });

    return getRefundDetails(id);
  }

  async function rejectRefund(
    id: string,
    input: RejectRefundInput,
    actor: AuthenticatedContext,
  ): Promise<RefundDetailsDto> {
    await repository.withTransaction(async (client) => {
      const ctx = await repository.lockRefundForUpdate(client, id);
      if (!ctx) {
        throw new NotFoundError('Refund request not found.', 'REFUND_NOT_FOUND');
      }

      if (ctx.refund.status !== 'REQUESTED' && ctx.refund.status !== 'APPROVED') {
        throw new ConflictError(
          `Only REQUESTED or APPROVED refunds can be rejected (current status: ${ctx.refund.status}).`,
          'INVALID_REFUND_STATE',
        );
      }

      await repository.markRejected(client, {
        refundId: id,
        rejectionReason: input.rejectionReason,
        adminRemarks: input.adminRemarks,
        actorUserId: actor.userId,
        actorEmail: actor.email,
      });

      await repository.writeAuditLog(client, {
        actorUserId: actor.userId,
        actorEmail: actor.email,
        refundId: id,
        action: 'REFUND_REJECTED',
        description: `Refund ${ctx.refund.refundNumber} was rejected.`,
        reason: input.rejectionReason,
        metadata: {
          paymentId: ctx.payment.id,
          transactionId: ctx.payment.transactionId,
          adminRemarks: input.adminRemarks ?? null,
        },
      });
    });

    return getRefundDetails(id);
  }

  async function processRefund(
    id: string,
    input: ProcessRefundInput,
    actor: AuthenticatedContext,
  ): Promise<RefundDetailsDto> {
    // Phase 1: Validate & lock atomically, transition to PROCESSING before calling external gateway
    const locked = await repository.withTransaction(async (client) => {
      const ctx = await repository.lockRefundForUpdate(client, id);
      if (!ctx) {
        throw new NotFoundError('Refund request not found.', 'REFUND_NOT_FOUND');
      }

      if (ctx.refund.status === 'COMPLETED') {
        throw new ConflictError(
          'This refund has already been completed.',
          'REFUND_ALREADY_COMPLETED',
        );
      }

      if (ctx.refund.status === 'PROCESSING') {
        throw new ConflictError(
          'This refund is already being processed.',
          'REFUND_ALREADY_PROCESSING',
        );
      }

      if (ctx.refund.status !== 'APPROVED' && ctx.refund.status !== 'FAILED') {
        throw new ConflictError(
          `Only APPROVED or FAILED refunds can be processed (current status: ${ctx.refund.status}).`,
          'INVALID_REFUND_STATE',
        );
      }

      if (ctx.payment.status !== 'SUCCESS') {
        throw new BadRequestError(
          'Only verified SUCCESS payments are eligible for refund processing.',
          'PAYMENT_NOT_REFUNDABLE',
        );
      }

      const remaining =
        ctx.payment.amount - ctx.completedRefundedTotal - ctx.inFlightProcessingTotal;
      if (ctx.refund.requestedAmount > remaining + 0.001) {
        throw new BadRequestError(
          `Refund exceeds the remaining refundable balance (${remaining.toFixed(2)} ${ctx.refund.currency}).`,
          'REFUND_EXCEEDS_BALANCE',
        );
      }

      // Fail closed if no real payment gateway is configured — never simulate success
      if (!gateway.isConfigured) {
        await repository.writeAuditLog(client, {
          actorUserId: actor.userId,
          actorEmail: actor.email,
          refundId: id,
          action: 'REFUND_PROCESS_BLOCKED',
          description: `Refund ${ctx.refund.refundNumber} could not be processed because no payment gateway is configured.`,
          reason: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
          metadata: { paymentId: ctx.payment.id },
        });
        throw new ServiceUnavailableError(
          'No live payment gateway is configured on this server. Connect a real gateway adapter (Razorpay/Stripe) before processing refunds.',
          'PAYMENT_GATEWAY_NOT_CONFIGURED',
        );
      }

      const gatewayPaymentId = ctx.refund.gatewayPaymentId ?? ctx.payment.gatewayReference;
      if (!gatewayPaymentId) {
        throw new BadRequestError(
          'Original payment is missing a gateway transaction reference and cannot be refunded via gateway.',
          'MISSING_GATEWAY_REFERENCE',
        );
      }

      await repository.markProcessing(client, {
        refundId: id,
        adminRemarks: input.adminRemarks,
        actorUserId: actor.userId,
        actorEmail: actor.email,
        gatewayName: gateway.gatewayName,
      });

      await repository.writeAuditLog(client, {
        actorUserId: actor.userId,
        actorEmail: actor.email,
        refundId: id,
        action: 'REFUND_PROCESSING_STARTED',
        description: `Refund ${ctx.refund.refundNumber} submitted to ${gateway.gatewayName}.`,
        reason: input.adminRemarks ?? null,
        metadata: { paymentId: ctx.payment.id, amount: ctx.refund.requestedAmount },
      });

      return { ctx, gatewayPaymentId };
    });

    // Phase 2: Invoke external payment gateway outside the DB lock
    const initialRefundDetails = await getRefundDetails(id);
    void notifyRefundEvent({
      stage: 'INITIATED',
      refundId: initialRefundDetails.id,
      refundNumber: initialRefundDetails.refundNumber,
      businessName: initialRefundDetails.businessName,
      businessEmail: initialRefundDetails.businessEmail,
      amount: initialRefundDetails.requestedAmount,
      currency: initialRefundDetails.currency,
      reason: initialRefundDetails.reason,
    });

    try {
      const result = await gateway.initiateRefund({
        refundId: locked.ctx.refund.id,
        refundNumber: locked.ctx.refund.refundNumber,
        gatewayPaymentId: locked.gatewayPaymentId,
        amount: locked.ctx.refund.requestedAmount,
        currency: locked.ctx.refund.currency,
        reason: locked.ctx.refund.reason,
      });

      let refundCompleted = false;
      await repository.withTransaction(async (client) => {
        if (result.verified && result.status === 'COMPLETED' && result.gatewayRefundId) {
          await repository.markCompleted(client, {
            refundId: id,
            paymentId: locked.ctx.payment.id,
            refundAmount: locked.ctx.refund.requestedAmount,
            originalPaymentAmount: locked.ctx.payment.amount,
            previousCompletedTotal: locked.ctx.completedRefundedTotal,
            refundReason: locked.ctx.refund.reason,
            gatewayRefundId: result.gatewayRefundId,
            gatewayResponse: result.rawSummary,
          });
          await repository.writeAuditLog(client, {
            actorUserId: actor.userId,
            actorEmail: actor.email,
            refundId: id,
            action: 'REFUND_COMPLETED',
            description: `Refund ${locked.ctx.refund.refundNumber} completed by ${result.gatewayName}.`,
            metadata: {
              gatewayRefundId: result.gatewayRefundId,
              amount: locked.ctx.refund.requestedAmount,
            },
          });
          refundCompleted = true;
        } else if (result.status === 'FAILED') {
          const failureReason =
            result.failureReason ?? 'Payment gateway declined the refund request.';
          await repository.markFailed(client, {
            refundId: id,
            gatewayName: result.gatewayName,
            failureReason,
            gatewayResponse: result.rawSummary,
          });
          await repository.writeAuditLog(client, {
            actorUserId: actor.userId,
            actorEmail: actor.email,
            refundId: id,
            action: 'REFUND_FAILED',
            description: `Refund ${locked.ctx.refund.refundNumber} failed at ${result.gatewayName}.`,
            reason: failureReason,
          });
        }
      });

      // Invalidate dashboard payment/revenue caches strictly after verified refund commits
      if (refundCompleted) {
        await invalidatePaymentDashboardCache();
        void notifyRefundEvent({
          stage: 'SUCCESS',
          refundId: initialRefundDetails.id,
          refundNumber: initialRefundDetails.refundNumber,
          businessName: initialRefundDetails.businessName,
          businessEmail: initialRefundDetails.businessEmail,
          amount: initialRefundDetails.requestedAmount,
          currency: initialRefundDetails.currency,
        });
      }
    } catch (err) {
      const failureReason =
        err instanceof Error ? err.message : 'Unexpected payment gateway error.';
      await repository.withTransaction(async (client) => {
        await repository.markFailed(client, {
          refundId: id,
          gatewayName: gateway.gatewayName,
          failureReason,
        });
        await repository.writeAuditLog(client, {
          actorUserId: actor.userId,
          actorEmail: actor.email,
          refundId: id,
          action: 'REFUND_FAILED',
          description: `Refund ${locked.ctx.refund.refundNumber} failed during gateway call.`,
          reason: failureReason,
        });
      });
      void notifyRefundEvent({
        stage: 'FAILED',
        refundId: initialRefundDetails.id,
        refundNumber: initialRefundDetails.refundNumber,
        businessName: initialRefundDetails.businessName,
        businessEmail: initialRefundDetails.businessEmail,
        amount: initialRefundDetails.requestedAmount,
        currency: initialRefundDetails.currency,
        reason: failureReason,
      });
      throw new AppError(502, failureReason, 'GATEWAY_REFUND_FAILED');
    }

    return getRefundDetails(id);
  }

  return {
    listPlanOptions,
    getStats,
    listRefunds,
    getRefundDetails,
    approveRefund,
    rejectRefund,
    processRefund,
  };
}

export type RefundService = ReturnType<typeof createRefundService>;
