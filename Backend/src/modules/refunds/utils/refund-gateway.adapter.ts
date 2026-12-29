import crypto from 'crypto';

export interface GatewayRefundRequest {
  refundId: string;
  refundNumber: string;
  gatewayPaymentId: string;
  amount: number;
  currency: string;
  reason: string;
}

export interface GatewayRefundResponse {
  verified: boolean;
  gatewayName: string;
  gatewayRefundId: string;
  status: 'COMPLETED' | 'PROCESSING' | 'FAILED';
  rawSummary: Record<string, string | number | boolean | null>;
  failureReason?: string;
}

export interface RefundGatewayAdapter {
  readonly isConfigured: boolean;
  readonly gatewayName: string;
  initiateRefund(request: GatewayRefundRequest): Promise<GatewayRefundResponse>;
  verifyWebhookSignature(rawBody: Buffer | string, signature: string): boolean;
}

/**
 * Verifies an HMAC-SHA256 webhook signature using constant-time comparison.
 */
export function verifyHmacSha256Signature(
  rawBody: Buffer | string,
  signature: string,
  webhookSecret: string,
): boolean {
  if (!signature || !webhookSecret) return false;
  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

/**
 * Default fail-closed adapter when no external payment gateway (e.g. Razorpay/Stripe)
 * is configured in the environment. Never simulates fake refund success.
 */
export function createUnconfiguredRefundGateway(): RefundGatewayAdapter {
  return {
    isConfigured: false,
    gatewayName: 'unconfigured',
    async initiateRefund(): Promise<GatewayRefundResponse> {
      throw new Error(
        'No payment gateway is configured on the server. Configure a live gateway adapter (e.g., Razorpay or Stripe) before processing refunds.',
      );
    },
    verifyWebhookSignature(): boolean {
      return false;
    },
  };
}
