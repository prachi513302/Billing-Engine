import type { Metadata } from 'next';
import { CustomerSubscriptionsContent } from '@/components/customer/CustomerSubscriptionsContent';

export const metadata: Metadata = {
  title: 'Subscriptions | Customer Portal',
  description: 'Track your active subscriptions, purchased services, and free trials on BillSphere.',
};

export default function CustomerSubscriptionsPage() {
  return <CustomerSubscriptionsContent />;
}
