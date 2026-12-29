import React from 'react';
import { BusinessDashboardLayout } from '@/components/business/dashboard/BusinessDashboardLayout';

export default function BusinessLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <BusinessDashboardLayout>{children}</BusinessDashboardLayout>;
}
