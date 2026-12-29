import React from 'react';
import Link from 'next/link';
import { ArrowRight, Building2, Check } from 'lucide-react';

const businessFeatures = [
  'Business Management',
  'Invoice Management',
  'Customer Management',
  'Payment Tracking',
];

export function BusinessRegistrationCard() {
  return (
    <article className="group flex flex-col h-full rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-7 sm:p-8 shadow-[0_1px_3px_rgba(17,24,39,0.04),0_8px_24px_-12px_rgba(17,24,39,0.08)] hover:border-[#2563EB]/60 hover:shadow-[0_4px_12px_rgba(37,99,235,0.08),0_16px_32px_-16px_rgba(17,24,39,0.12)] transition-all duration-200">
      <div className="flex items-start justify-between gap-4 mb-6">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#2563EB] text-[#FFFFFF] shadow-sm">
          <Building2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-3 py-1 text-xs font-semibold text-[#2563EB]">
          Business
        </span>
      </div>

      <h2 className="text-xl font-bold tracking-tight text-[#111827] mb-2">
        Business Account
      </h2>
      <p className="text-sm leading-relaxed text-[#6B7280] mb-6">
        Manage your business operations, customers, invoices, subscriptions and payments
        from one centralized platform.
      </p>

      <div className="border-t border-[#E5E7EB] pt-5 mb-8 flex-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#6B7280] mb-3.5">
          Included features
        </p>
        <ul className="space-y-3">
          {businessFeatures.map((feature) => (
            <li key={feature} className="flex items-center gap-2.5 text-sm text-[#111827]">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#2563EB]">
                <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
              </span>
              <span className="font-medium">{feature}</span>
            </li>
          ))}
        </ul>
      </div>

      <Link
        href="/register/business"
        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] border border-[#2563EB] px-6 text-[15px] font-semibold text-[#FFFFFF] shadow-[0_1px_2px_rgba(37,99,235,0.2)] hover:bg-[#1D4ED8] hover:border-[#1D4ED8] transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#2563EB]/20"
      >
        <span>Register Your Business</span>
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </Link>
    </article>
  );
}
