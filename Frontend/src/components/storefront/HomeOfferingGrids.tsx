'use client';

import { useState } from 'react';
import { StaggerContainer, StaggerItem } from '@/components/animations/StaggerContainer';
import type { PublicOffering } from '@/types/storefront.types';
import { OFFERING_GRID } from './layout-parts';
import { OfferingDetailModal } from './OfferingDetailModal';
import { StorefrontOfferingCard } from './StorefrontOfferingCard';

export function HomeServicesGrid({
  slug,
  offerings,
}: {
  slug: string;
  offerings: PublicOffering[];
}) {
  const [selected, setSelected] = useState<PublicOffering | null>(null);

  return (
    <>
      <StaggerContainer className={OFFERING_GRID}>
        {offerings.map((item) => (
          <StaggerItem key={item.id}>
            <StorefrontOfferingCard
              slug={slug}
              offering={item}
              onViewDetails={setSelected}
            />
          </StaggerItem>
        ))}
      </StaggerContainer>

      <OfferingDetailModal
        slug={slug}
        offering={selected}
        onClose={() => setSelected(null)}
      />
    </>
  );
}

export function HomePlansGrid({
  slug,
  plans,
}: {
  slug: string;
  plans: PublicOffering[];
}) {
  const [selected, setSelected] = useState<PublicOffering | null>(null);

  return (
    <>
      <StaggerContainer className={OFFERING_GRID}>
        {plans.map((plan) => (
          <StaggerItem key={plan.id}>
            <StorefrontOfferingCard
              slug={slug}
              offering={plan}
              onViewDetails={setSelected}
            />
          </StaggerItem>
        ))}
      </StaggerContainer>

      <OfferingDetailModal
        slug={slug}
        offering={selected}
        onClose={() => setSelected(null)}
      />
    </>
  );
}
