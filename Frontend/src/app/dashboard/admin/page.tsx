import type { Metadata } from 'next';
import { AdminDashboard } from '@/features/auth/components/admin-dashboard';

export const metadata: Metadata = {
  title: 'Super Admin Dashboard',
  description: 'BillSphere platform administration overview dashboard.',
};

export default function AdminDashboardPage() {
  return <AdminDashboard />;
}
