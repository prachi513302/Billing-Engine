import type { Metadata } from 'next';
import { CustomersContent } from '@/components/business/customers/CustomersContent';

export const metadata: Metadata = {
  title: 'Customers',
  description: 'Customers who bought from your business.',
};

export default function BusinessCustomersPage() {
  return <CustomersContent />;
}
