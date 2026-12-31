import React from 'react';
import { CustomerPortalLayout } from '@/components/customer/CustomerPortalLayout';

export default function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <CustomerPortalLayout>{children}</CustomerPortalLayout>;
}
