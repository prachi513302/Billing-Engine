'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Calendar, Check, Clock, X } from 'lucide-react';
import { storefrontImageUrl } from '@/lib/storefront-api';
import type { PublicOffering } from '@/types/storefront.types';
import {
  buildGetStartedHref,
  formatAccessLabel,
  formatBillingInterval,
  formatBillingLabel,
  formatMoney,
  cleanFeature,
} from './format';

export function OfferingDetailModal({
  slug,
  offering,
  onClose,
}: {
  slug: string;
  offering: PublicOffering | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!offering) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [offering, onClose]);

  const imageSrc = storefrontImageUrl(offering?.imageUrl);
  const accessLabel = offering ? formatAccessLabel(offering) : null;

  return (
    <AnimatePresence>
      {offering && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="offering-detail-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="absolute inset-0 bg-navy-900/50 backdrop-blur-sm"
            aria-hidden="true"
          />

          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close details"
              className="absolute right-4 top-4 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-600 shadow-sm transition-colors hover:bg-slate-100 hover:text-navy-900"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="overflow-y-auto">
              {imageSrc && (
                <div className="h-56 w-full overflow-hidden bg-slate-100">
                  <img
                    src={imageSrc}
                    alt={offering.name}
                    className="h-full w-full object-cover"
                  />
                </div>
              )}

              <div className="p-6 sm:p-8">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 ring-1 ring-brand-100">
                    {offering.type === 'FREE_TRIAL'
                      ? `${offering.trialDurationDays ?? 14}-Day Free Trial`
                      : offering.type === 'SUBSCRIPTION'
                        ? 'Subscription Plan'
                        : 'One-Time Payment'}
                  </span>
                  {offering.category && (
                    <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                      {offering.category}
                    </span>
                  )}
                </div>

                <h2
                  id="offering-detail-title"
                  className="mt-4 text-2xl font-bold tracking-tight text-navy-900"
                >
                  {offering.name}
                </h2>

                <div className="mt-3 flex flex-wrap items-baseline gap-2">
                  {offering.type === 'FREE_TRIAL' ? (
                    <>
                      <span className="text-3xl font-bold text-navy-900">Free</span>
                      <span className="inline-flex items-center gap-1 text-sm text-slate-500">
                        <Clock className="h-4 w-4" aria-hidden="true" />
                        {offering.trialDurationDays ?? 14} days duration
                      </span>
                    </>
                  ) : offering.price !== null ? (
                    <>
                      <span className="text-3xl font-bold text-navy-900">
                        {formatMoney(offering.price, offering.currency)}
                      </span>
                      <span className="text-sm font-medium text-slate-500">
                        {offering.type === 'SUBSCRIPTION'
                          ? `${formatBillingInterval(offering)} · ${formatBillingLabel(offering)}`
                          : 'One-time payment'}
                      </span>
                    </>
                  ) : null}
                </div>

                {accessLabel && (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-navy-700">
                    <Clock className="h-4 w-4 text-brand-600" aria-hidden="true" />
                    {accessLabel}
                  </p>
                )}

                {(offering.availableFrom || offering.availableUntil) && (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-slate-600">
                    <Calendar className="h-4 w-4 text-brand-600" aria-hidden="true" />
                    <span>
                      Available {offering.availableFrom ?? 'now'} to{' '}
                      {offering.availableUntil ?? 'ongoing'}
                    </span>
                  </p>
                )}

                {offering.description && (
                  <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                    {offering.description}
                  </p>
                )}

                {offering.features.length > 0 && (
                  <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50/70 p-5">
                    <h3 className="text-sm font-semibold text-navy-900">
                      Features &amp; Benefits Included
                    </h3>
                    <ul className="mt-3 grid grid-cols-1 gap-2.5 text-sm text-navy-700 sm:grid-cols-2">
                      {offering.features.map((feature, idx) => (
                        <li key={`${offering.id}-detail-f-${idx}`} className="flex items-start gap-2">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                          <span>{cleanFeature(feature)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-navy-800 transition-colors hover:bg-slate-50"
                  >
                    Close
                  </button>
                  <Link
                    href={buildGetStartedHref(slug, offering)}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 text-sm font-semibold text-white shadow-[0_8px_20px_-8px_rgba(37,99,235,0.6)] transition-colors hover:bg-brand-700"
                  >
                    <span>
                      {offering.type === 'FREE_TRIAL' ? 'Start Free Trial' : 'Get Started'}
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
