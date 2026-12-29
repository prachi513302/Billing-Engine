'use client';

import React from 'react';
import { SubscriptionStatusPageView } from '@/components/subscriptions/SubscriptionStatusPageView';

export default function PendingSubscriptionsPage() {
  return (
    <SubscriptionStatusPageView
      status="PENDING"
      title="Pending Subscriptions"
      description="Subscriptions awaiting payment verification and activation. Pending records are not treated as active."
    />
  );
}
