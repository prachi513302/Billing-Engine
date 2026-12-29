'use client';

import React from 'react';
import { InvoiceBucketPageView } from '@/components/invoices/InvoiceBucketPageView';

export default function OverdueInvoicesPage() {
  return (
    <InvoiceBucketPageView
      bucket="overdue"
      title="Overdue Invoices"
      description="Unpaid invoices past their due dates. Send payment reminders directly from this view."
    />
  );
}
