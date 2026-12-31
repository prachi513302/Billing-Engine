import type { Metadata } from 'next';
import { CheckoutContent } from '@/components/business/checkout/CheckoutContent';

export const metadata: Metadata = {
  title: 'Checkout',
  description: 'Buy or renew your BillSphere plan.',
};

export default async function BusinessCheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string; billing?: string }>;
}) {
  const { plan, billing } = await searchParams;
  return <CheckoutContent plan={plan} billing={billing} />;
}
