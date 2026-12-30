'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CreditCard, Repeat, Sparkles } from 'lucide-react';
import { ScrollReveal } from '@/components/animations/ScrollReveal';
import { StaggerContainer, StaggerItem } from '@/components/animations/StaggerContainer';
import type { PublicOffering, StorefrontPricingData } from '@/types/storefront.types';
import { OFFERING_GRID } from './layout-parts';
import { OfferingDetailModal } from './OfferingDetailModal';
import { StorefrontOfferingCard } from './StorefrontOfferingCard';

function EmptySectionCard({
  message,
  contactHref,
}: {
  message: string;
  contactHref: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-10 text-center">
      <p className="text-sm text-slate-600">{message}</p>
      <Link
        href={contactHref}
        className="mt-3 inline-flex text-sm font-semibold text-brand-600 hover:text-brand-700"
      >
        Contact us for details
      </Link>
    </div>
  );
}

export function PricingCatalogView({
  slug,
  data,
}: {
  slug: string;
  data: StorefrontPricingData;
}) {
  const [selected, setSelected] = useState<PublicOffering | null>(null);
  const contactHref = `/store/${slug}/contact`;

  return (
    <div className="space-y-16">
      {/* 1. Free Trial Section */}
      <ScrollReveal>
        <section id="free-trial" className="scroll-mt-24">
          <div className="mb-8 text-center">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 ring-1 ring-brand-100">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                14-Day Free Trial
              </span>
              <h2 className="mt-3 text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">
                Try Before You Commit
              </h2>
              <p className="mx-auto mt-1.5 max-w-2xl text-sm text-slate-600 sm:text-base">
                Experience eligible offerings free for 14 days with instant activation once you sign in.
              </p>
            </div>
          </div>

          {data.freeTrials.length > 0 ? (
            <StaggerContainer className={OFFERING_GRID}>
              {data.freeTrials.map((trial) => (
                <StaggerItem key={trial.id}>
                  <StorefrontOfferingCard
                    slug={slug}
                    offering={trial}
                    ctaLabel="Start Free Trial"
                    onViewDetails={setSelected}
                  />
                </StaggerItem>
              ))}
            </StaggerContainer>
          ) : (
            <EmptySectionCard
              message="No 14-day free trial offerings are currently published."
              contactHref={contactHref}
            />
          )}
        </section>
      </ScrollReveal>

      {/* 2. Subscription Plans Section */}
      <ScrollReveal delay={0.05}>
        <section id="subscriptions" className="scroll-mt-24">
          <div className="mb-8 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 ring-1 ring-brand-100">
              <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
              Subscription Plans
            </span>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">
              Recurring Plans
            </h2>
            <p className="mx-auto mt-1.5 max-w-2xl text-sm text-slate-600 sm:text-base">
              Predictable monthly or yearly plans configured directly by {data.business.name}.
            </p>
          </div>

          {data.subscriptionPlans.length > 0 ? (
            <StaggerContainer className={OFFERING_GRID}>
              {data.subscriptionPlans.map((plan) => (
                <StaggerItem key={plan.id}>
                  <StorefrontOfferingCard
                    slug={slug}
                    offering={plan}
                    onViewDetails={setSelected}
                  />
                </StaggerItem>
              ))}
            </StaggerContainer>
          ) : (
            <EmptySectionCard
              message="No recurring subscription plans are currently published."
              contactHref={contactHref}
            />
          )}
        </section>
      </ScrollReveal>

      {/* 3. One-Time Payment Section */}
      <ScrollReveal delay={0.08}>
        <section id="one-time" className="scroll-mt-24">
          <div className="mb-8 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 ring-1 ring-brand-100">
              <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
              One-Time Payment
            </span>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">
              Single-Purchase Offerings
            </h2>
            <p className="mx-auto mt-1.5 max-w-2xl text-sm text-slate-600 sm:text-base">
              Pay once for products, fixed-duration access, or dedicated service deliveries.
            </p>
          </div>

          {data.oneTimeOfferings.length > 0 ? (
            <StaggerContainer className={OFFERING_GRID}>
              {data.oneTimeOfferings.map((item) => (
                <StaggerItem key={item.id}>
                  <StorefrontOfferingCard
                    slug={slug}
                    offering={item}
                    onViewDetails={setSelected}
                  />
                </StaggerItem>
              ))}
            </StaggerContainer>
          ) : (
            <EmptySectionCard
              message="No one-time payment offerings are currently published."
              contactHref={contactHref}
            />
          )}
        </section>
      </ScrollReveal>

      <OfferingDetailModal
        slug={slug}
        offering={selected}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}
