'use client';

import React from 'react';
import { SubscriptionStatusPageView } from '@/components/subscriptions/SubscriptionStatusPageView';

export default function CancelledSubscriptionsPage() {
  return (
    <SubscriptionStatusPageView
      status="CANCELLED"
      title="Cancelled Subscriptions"
      description="Terminated subscriptions retained permanently for audit and billing history."
    />
  );
}
