import type { Metadata } from 'next';
import { BusinessDashboardContent } from '@/components/business/dashboard/BusinessDashboardContent';

export const metadata: Metadata = {
  title: 'Business Dashboard',
  description: 'Monitor revenue, invoices, payments, customers, and subscription status on BillSphere.',
};

export default function BusinessDashboardPage() {
  return <BusinessDashboardContent />;
}
