import type { Metadata } from 'next';
import { CustomerDashboardContent } from '@/components/customer/CustomerDashboardContent';

export const metadata: Metadata = {
  title: 'Customer Dashboard',
  description: 'View your subscriptions, payments, invoices, and account settings on BillSphere.',
};

export default function CustomerDashboardPage() {
  return <CustomerDashboardContent />;
}
