'use client';

import React from 'react';
import { SubscriptionStatusPageView } from '@/components/subscriptions/SubscriptionStatusPageView';

export default function ActiveSubscriptionsPage() {
  return (
    <SubscriptionStatusPageView
      status="ACTIVE"
      title="Active Subscriptions"
      description="All currently active subscriptions across businesses and customers."
    />
  );
}
