'use client';

import React from 'react';
import { SubscriptionStatusPageView } from '@/components/subscriptions/SubscriptionStatusPageView';

export default function ExpiredSubscriptionsPage() {
  return (
    <SubscriptionStatusPageView
      status="EXPIRED"
      title="Expired Subscriptions"
      description="Subscriptions that have reached the end of their billing cycle without renewal."
    />
  );
}
