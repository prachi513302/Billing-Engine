import type { Metadata } from 'next';
import { OfferingsPage } from '@/components/business/offerings/OfferingsPage';

export const metadata: Metadata = { title: 'Subscription Plans' };

export default function Page() {
  return <OfferingsPage section="subscription-plans" />;
}
