import type { Metadata } from 'next';
import { BusinessSettingsContent } from '@/components/business/settings/BusinessSettingsContent';

export const metadata: Metadata = {
  title: 'Business Settings',
  description: 'Manage your business details and password.',
};

export default function BusinessSettingsPage() {
  return <BusinessSettingsContent />;
}
