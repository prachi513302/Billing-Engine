'use client';

import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowRight, Check, Clock, Layers, Sparkles } from 'lucide-react';
import { storefrontImageUrl } from '@/lib/storefront-api';
import type { PublicOffering } from '@/types/storefront.types';
import {
  buildGetStartedHref,
  cleanFeature,
  formatAccessLabel,
  formatBillingInterval,
  formatBillingLabel,
  formatMoney,
} from './format';

export function StorefrontOfferingCard({
  slug,
  offering,
  onViewDetails,
  ctaLabel,
}: {
  slug: string;
  offering: PublicOffering;
  onViewDetails?: (offering: PublicOffering) => void;
  ctaLabel?: string;
}) {
  const imageSrc = storefrontImageUrl(offering.imageUrl);
  const accessLabel = formatAccessLabel(offering);
  const getStartedHref = buildGetStartedHref(slug, offering);

  const badgeText =
    offering.type === 'FREE_TRIAL'
      ? `${offering.trialDurationDays ?? 14}-Day Free Trial`
      : offering.type === 'ONE_TIME'
        ? offering.category || 'One-Time Payment'
        : formatBillingLabel(offering);

  const defaultCta =
    offering.type === 'FREE_TRIAL' ? 'Start Free Trial' : 'Get Started';

  return (
    <motion.article
      whileHover={{ y: -3 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-t-4 border-slate-200/90 border-t-brand-600 bg-white shadow-card transition-shadow duration-200 hover:border-brand-200/90 hover:shadow-card-hover"
    >
      {offering.type !== 'SUBSCRIPTION' && (
        <div className="relative h-36 w-full overflow-hidden bg-gradient-to-br from-slate-50 via-brand-50/60 to-slate-100">
          {imageSrc ? (
            <img
              src={imageSrc}
              alt={offering.name}
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-brand-600/60">
              {offering.type === 'FREE_TRIAL' ? (
                <Sparkles className="h-10 w-10" aria-hidden="true" />
              ) : (
                <Layers className="h-10 w-10" aria-hidden="true" />
              )}
            </div>
          )}
          <span className="absolute left-3.5 top-3.5 inline-flex items-center rounded-full border border-white/80 bg-white/95 px-3 py-1 text-xs font-semibold text-brand-700 shadow-sm backdrop-blur-sm">
            {badgeText}
          </span>
        </div>
      )}

      <div className="flex flex-1 flex-col p-6">
        {offering.type === 'SUBSCRIPTION' ? (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 ring-1 ring-brand-100">
              Subscription Plan
            </span>
            <span className="text-xs font-medium text-slate-500">
              {formatBillingLabel(offering)}
            </span>
          </div>
        ) : (
          offering.category &&
          offering.type === 'FREE_TRIAL' && (
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              {offering.category}
            </p>
          )
        )}

        <h3 className="text-lg font-bold tracking-tight text-navy-900">
          {offering.name}
        </h3>

        {offering.description && (
          <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600">
            {offering.description}
          </p>
        )}

        <div className="mt-4">
          {offering.type === 'FREE_TRIAL' ? (
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-navy-900">Free</span>
              <span className="inline-flex items-center gap-1 text-sm font-medium text-slate-500">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {offering.trialDurationDays ?? 14} days
              </span>
            </div>
          ) : offering.price !== null ? (
            <div className="flex flex-wrap items-baseline gap-1.5">
              <span className="text-3xl font-bold tracking-tight text-navy-900">
                {formatMoney(offering.price, offering.currency)}
              </span>
              {offering.type === 'SUBSCRIPTION' ? (
                <span className="text-sm font-medium text-slate-500">
                  {formatBillingInterval(offering)}
                </span>
              ) : (
                <span className="text-sm font-medium text-slate-500">one-time</span>
              )}
            </div>
          ) : null}

          {accessLabel && (
            <p className="mt-1 text-xs font-medium text-slate-500">{accessLabel}</p>
          )}
        </div>

        {offering.features.length > 0 && (
          <ul className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 text-sm text-navy-700">
            {offering.features.slice(0, 5).map((feature, idx) => (
              <li key={`${offering.id}-f-${idx}`} className="flex items-start gap-2.5">
                <Check
                  className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
                  aria-hidden="true"
                />
                <span>{cleanFeature(feature)}</span>
              </li>
            ))}
            {offering.features.length > 5 && (
              <li className="text-xs font-medium text-slate-500">
                + {offering.features.length - 5} more included
              </li>
            )}
          </ul>
        )}

        <div className="mt-auto flex flex-col gap-2 pt-6">
          <motion.div whileTap={{ scale: 0.98 }}>
            <Link
              href={getStartedHref}
              className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white shadow-[0_6px_16px_-8px_rgba(37,99,235,0.6)] transition-colors hover:bg-brand-700"
            >
              <span>{ctaLabel ?? defaultCta}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </motion.div>
          {onViewDetails && (
            <button
              type="button"
              onClick={() => onViewDetails(offering)}
              className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-navy-800 transition-colors hover:border-slate-300 hover:bg-slate-50"
            >
              View Details
            </button>
          )}
        </div>
      </div>
    </motion.article>
  );
}
