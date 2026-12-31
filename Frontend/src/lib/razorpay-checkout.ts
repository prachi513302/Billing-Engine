/** Loads Razorpay Checkout and opens its popup. Only the public key ID is used here. */
import type { CheckoutOrder, PaymentProof } from '@/types/checkout.types';

const SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: 'payment.failed', handler: (e: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

let loading: Promise<void> | null = null;

export function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error('Could not load the payment window. Check your connection and try again.'));
    };
    document.body.appendChild(script);
  });
  return loading;
}

export type CheckoutResult =
  | { paid: true; proof: PaymentProof }
  | { paid: false; failure: string | null };

/** Resolves when the customer pays or closes the popup. */
export async function openRazorpayCheckout(order: CheckoutOrder): Promise<CheckoutResult> {
  await loadRazorpay();
  const Razorpay = window.Razorpay;
  if (!Razorpay) throw new Error('The payment window is unavailable.');

  return new Promise((resolve) => {
    let failure: string | null = null;
    const prefill = Object.fromEntries(
      Object.entries(order.prefill ?? {}).filter(([, value]) => Boolean(value)),
    );
    const popup = new Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      ...(order.timeoutSeconds ? { timeout: order.timeoutSeconds } : {}),
      amount: order.amount,
      currency: order.currency,
      name: order.businessName ?? 'BillSphere',
      description: order.description,
      prefill,
      theme: { color: '#2563EB' },
      handler: (response: RazorpayResponse) =>
        resolve({
          paid: true,
          proof: {
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature,
          },
        }),
      modal: { ondismiss: () => resolve({ paid: false, failure }) },
    });
    // The popup stays open after a failure so the customer can retry.
    popup.on('payment.failed', (event) => {
      failure = event.error?.description ?? 'Payment failed.';
    });
    popup.open();
  });
}
