/** When Razorpay says a payment was made, so a late webhook is judged fairly. */
import { callRazorpay, platformAccount } from '../checkout/razorpay-gateway';

export async function gatewayPaidAt(paymentId: string, account = platformAccount): Promise<Date> {
  const payment = (await callRazorpay(
    'payments.fetch',
    (client) => client.payments.fetch(paymentId),
    account,
  )) as unknown as { created_at?: number };
  return payment.created_at ? new Date(payment.created_at * 1000) : new Date();
}
