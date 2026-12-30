import type { Metadata } from 'next';
import { OfferingsPage } from '@/components/business/offerings/OfferingsPage';

export const metadata: Metadata = { title: 'Free Trial – 14 Days' };

export default function Page() {
  return <OfferingsPage section="free-trials" />;
}
