'use client';

import React from 'react';
import { InvoiceBucketPageView } from '@/components/invoices/InvoiceBucketPageView';

export default function DraftInvoicesPage() {
  return (
    <InvoiceBucketPageView
      bucket="drafts"
      title="Draft Invoices"
      description="Manage editable draft invoices before finalizing and issuing them to businesses."
    />
  );
}
