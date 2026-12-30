import type { Metadata } from 'next';
import { OfferingsPage } from '@/components/business/offerings/OfferingsPage';

export const metadata: Metadata = { title: 'One-Time Payments' };

export default function Page() {
  return <OfferingsPage section="one-time" />;
}
