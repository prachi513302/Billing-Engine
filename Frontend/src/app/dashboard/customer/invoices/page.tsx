import type { Metadata } from 'next';
import { CustomerInvoicesContent } from '@/components/customer/CustomerInvoicesContent';

export const metadata: Metadata = {
  title: 'Invoices | Customer Portal',
  description: 'View and print your invoices and payment receipts on BillSphere.',
};

export default function CustomerInvoicesPage() {
  return <CustomerInvoicesContent />;
}
