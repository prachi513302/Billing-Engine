import type { Metadata } from 'next';
import { CustomerSettingsContent } from '@/components/customer/CustomerSettingsContent';

export const metadata: Metadata = {
  title: 'Settings | Customer Portal',
  description: 'Manage your BillSphere customer profile and password settings.',
};

export default function CustomerSettingsPage() {
  return <CustomerSettingsContent />;
}
