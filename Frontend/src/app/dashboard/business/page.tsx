import type { Metadata } from 'next';
import { BusinessDashboard } from '@/features/auth/components/business-dashboard';

export const metadata: Metadata = {
  title: 'Business Dashboard',
};

export default function BusinessDashboardPage() {
  return <BusinessDashboard />;
}
