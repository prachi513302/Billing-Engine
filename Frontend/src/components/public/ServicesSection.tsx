'use client';

import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  FileSpreadsheet,
  FileText,
  ReceiptIndianRupee,
  RefreshCw,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import { ScrollReveal } from '@/components/animations/ScrollReveal';
import {
  StaggerContainer,
  StaggerItem,
} from '@/components/animations/StaggerContainer';

const SERVICES = [
  {
    icon: FileText,
    title: 'Automated Invoicing',
    description:
      'Generate, issue, email, and track PDF invoices through every lifecycle state — from drafts and partial payments to overdue alerts.',
    accent: 'from-blue-500 to-brand-600',
  },
  {
    icon: RefreshCw,
    title: 'Subscription Management',
    description:
      'Configure monthly or annual plans, automate renewals, process upgrades or cancellations, and maintain complete subscription histories.',
    accent: 'from-sky-500 to-blue-600',
  },
  {
    icon: FileSpreadsheet,
    title: 'Credit Notes & Adjustments',
    description:
      'Issue compliant credit notes against issued or paid invoices with transparent audit trails and balanced ledger entries.',
    accent: 'from-indigo-500 to-brand-600',
  },
  {
    icon: ReceiptIndianRupee,
    title: 'GST & Tax Compliance',
    description:
      'Built-in GSTIN validation, automatic tax computation, and tax-ready summaries so your finance team stays audit-prepared.',
    accent: 'from-brand-600 to-indigo-600',
  },
  {
    icon: Users,
    title: 'Role-Based Portals',
    description:
      'Dedicated Super Admin, Business, and Customer dashboards with invitation-verified onboarding and granular access control.',
    accent: 'from-cyan-600 to-brand-600',
  },
  {
    icon: BarChart3,
    title: 'Revenue Analytics',
    description:
      'Monitor collection rates, active subscription distribution, invoice status buckets, and recurring revenue trends in real time.',
    accent: 'from-blue-600 to-sky-500',
  },
] as const;

export function ServicesSection() {
  return (
    <section
      id="services"
      aria-labelledby="services-heading"
      className="bg-white py-20 sm:py-24 lg:py-28"
    >
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-600">
            Services Overview
          </p>
          <h2
            id="services-heading"
            className="mt-3 text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl"
          >
            Everything your billing stack needs, unified
          </h2>
          <p className="mt-4 text-base text-slate-600">
            Replace fragmented spreadsheets and manual follow-ups with an
            automated billing engine designed for SaaS and service businesses.
          </p>
        </ScrollReveal>

        <StaggerContainer
          staggerDelay={0.07}
          className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          {SERVICES.map((service) => {
            const Icon = service.icon;
            return (
              <StaggerItem key={service.title}>
                <motion.div
                  whileHover={{ y: -4 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                  className="group flex h-full flex-col rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-shadow duration-200 hover:border-brand-200 hover:shadow-[0_16px_40px_-20px_rgba(37,99,235,0.2)]"
                >
                  <span
                    className={`inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${service.accent} text-white shadow-[0_8px_20px_-8px_rgba(37,99,235,0.5)]`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 text-lg font-semibold text-navy-900">
                    {service.title}
                  </h3>
                  <p className="mt-2.5 flex-1 text-sm leading-relaxed text-slate-600">
                    {service.description}
                  </p>
                  <Link
                    href="/services"
                    className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 transition-colors group-hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40 rounded"
                  >
                    <span>Learn more</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </Link>
                </motion.div>
              </StaggerItem>
            );
          })}
        </StaggerContainer>
      </div>
    </section>
  );
}
