import type { Metadata } from 'next';
import { CustomerPaymentsContent } from '@/components/customer/CustomerPaymentsContent';

export const metadata: Metadata = {
  title: 'Payments | Customer Portal',
  description: 'Review your payment history and transaction references on BillSphere.',
};

export default function CustomerPaymentsPage() {
  return <CustomerPaymentsContent />;
}
