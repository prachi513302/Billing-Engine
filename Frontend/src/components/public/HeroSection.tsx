'use client';

import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  FileCheck2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { motion } from 'motion/react';
import { FloatingElement } from '@/components/animations/FloatingElement';

const PREVIEW_INVOICES = [
  {
    id: 'INV-2026-1042',
    client: 'Northstar Cloud Pvt Ltd',
    plan: 'Growth Annual',
    amount: '₹48,500',
    status: 'Paid',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    id: 'INV-2026-1041',
    client: 'Meridian Labs',
    plan: 'Enterprise Monthly',
    amount: '₹1,12,000',
    status: 'Issued',
    badgeClass: 'bg-brand-50 text-brand-700 border-brand-200',
  },
  {
    id: 'INV-2026-1040',
    client: 'Vertex Logistics',
    plan: 'Starter Plus',
    amount: '₹18,200',
    status: 'Pending',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    id: 'INV-2026-1039',
    client: 'Bluepeak Retail',
    plan: 'Growth Monthly',
    amount: '₹24,990',
    status: 'Paid',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
] as const;

export function HeroSection() {
  return (
    <section className="relative overflow-hidden bg-white pt-14 pb-20 sm:pt-20 sm:pb-24 lg:pt-24 lg:pb-28">
      {/* Subtle animated light-blue ambient background */}
      <div
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
        aria-hidden="true"
      >
        <div
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              'radial-gradient(#dbeafe 1px, transparent 1px)',
            backgroundSize: '28px 28px',
            maskImage:
              'radial-gradient(ellipse 75% 65% at 50% 25%, #000 50%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 75% 65% at 50% 25%, #000 50%, transparent 100%)',
          }}
        />
        <motion.div
          animate={{ scale: [1, 1.08, 1], opacity: [0.45, 0.65, 0.45] }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-32 left-1/2 h-[480px] w-[780px] -translate-x-1/2 rounded-full bg-gradient-to-br from-blue-100 via-sky-50 to-indigo-100 blur-3xl"
        />
        <motion.div
          animate={{ x: [0, 24, 0], y: [0, -14, 0] }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-36 -left-24 h-72 w-72 rounded-full bg-blue-100/50 blur-3xl"
        />
        <motion.div
          animate={{ x: [0, -22, 0], y: [0, 18, 0] }}
          transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-44 -right-24 h-80 w-80 rounded-full bg-indigo-100/45 blur-3xl"
        />
      </div>

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Hero copy */}
        <div className="mx-auto max-w-3xl text-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="inline-flex items-center gap-2 rounded-full border border-brand-200/80 bg-brand-50/90 px-3.5 py-1.5 text-xs font-semibold text-brand-700 shadow-sm"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Billing Engine as a Service &middot; GST-Ready</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="mt-6 text-4xl font-bold tracking-tight text-navy-900 sm:text-5xl lg:text-[56px] lg:leading-[1.08]"
          >
            Simplify Your Business Billing with{' '}
            <span className="bg-gradient-to-r from-brand-600 via-blue-500 to-indigo-600 bg-clip-text text-transparent">
              BillSphere
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg"
          >
            Automate recurring subscriptions, generate GST-compliant PDF
            invoices, issue credit notes, and monitor real-time revenue across
            businesses and customers from one unified platform.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row"
          >
            <motion.div
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
              className="w-full sm:w-auto"
            >
              <Link
                href="/register/business"
                className="group inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 text-sm font-semibold text-white shadow-[0_10px_28px_-10px_rgba(37,99,235,0.65)] transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/45 focus-visible:ring-offset-2 sm:w-auto"
              >
                <span>Start Free Workspace</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </motion.div>

            <motion.div
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
              className="w-full sm:w-auto"
            >
              <Link
                href="/pricing"
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-6 text-sm font-semibold text-navy-800 shadow-sm transition-colors hover:border-brand-200 hover:bg-brand-50/40 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40 focus-visible:ring-offset-2 sm:w-auto"
              >
                <span>Explore Pricing</span>
              </Link>
            </motion.div>
          </motion.div>

          <motion.ul
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.34 }}
            className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500"
          >
            <li className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
              No credit card required
            </li>
            <li className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
              Role-based security
            </li>
            <li className="inline-flex items-center gap-1.5">
              <FileCheck2 className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
              Automated PDF invoices
            </li>
          </motion.ul>
        </div>

        {/* Dashboard preview with floating billing cards */}
        <motion.div
          initial={{ opacity: 0, y: 28, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.32, ease: [0.16, 1, 0.3, 1] }}
          className="relative mx-auto mt-14 max-w-5xl lg:mt-16"
        >
          {/* Floating Card 1: Payment Received (top-left on lg+) */}
          <div className="pointer-events-none hidden lg:block absolute -left-8 top-12 z-20">
            <FloatingElement amplitude={7} duration={5.2} delay={0}>
              <div className="w-56 rounded-2xl border border-slate-200/90 bg-white/95 p-3.5 shadow-[0_18px_40px_-16px_rgba(15,23,42,0.2)] backdrop-blur">
                <div className="flex items-start gap-3">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/70">
                    <CheckCircle2 className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Payment Received
                    </p>
                    <p className="mt-0.5 text-base font-bold tabular-nums text-navy-900">
                      +₹48,500
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      INV-2026-1042 &middot; Paid
                    </p>
                  </div>
                </div>
              </div>
            </FloatingElement>
          </div>

          {/* Floating Card 2: Subscription Sync (top-right on lg+) */}
          <div className="pointer-events-none hidden lg:block absolute -right-8 top-24 z-20">
            <FloatingElement amplitude={8} duration={6} delay={0.8}>
              <div className="w-56 rounded-2xl border border-brand-200/70 bg-white/95 p-3.5 shadow-[0_18px_40px_-16px_rgba(37,99,235,0.22)] backdrop-blur">
                <div className="flex items-start gap-3">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-200/80">
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Auto-Renewal Sync
                    </p>
                    <p className="mt-0.5 text-base font-bold tabular-nums text-navy-900">
                      128 Active Plans
                    </p>
                    <p className="text-[11px] text-emerald-600 font-medium">
                      +14.2% this month
                    </p>
                  </div>
                </div>
              </div>
            </FloatingElement>
          </div>

          {/* Floating Card 3: GST Summary (bottom-right on lg+) */}
          <div className="pointer-events-none hidden lg:block absolute -right-5 -bottom-6 z-20">
            <FloatingElement amplitude={6} duration={5.8} delay={1.4}>
              <div className="w-52 rounded-2xl border border-slate-200/90 bg-white/95 p-3.5 shadow-[0_18px_40px_-16px_rgba(15,23,42,0.18)] backdrop-blur">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Tax Summary
                  </span>
                  <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-700">
                    GST 18%
                  </span>
                </div>
                <p className="mt-1.5 text-base font-bold tabular-nums text-navy-900">
                  ₹1,42,830
                </p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-brand-500 to-indigo-500" />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Reconciled &amp; ready to export
                </p>
              </div>
            </FloatingElement>
          </div>

          {/* Main Dashboard Mockup Shell */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_32px_80px_-28px_rgba(15,23,42,0.22)] ring-1 ring-slate-900/5">
            {/* Browser chrome bar */}
            <div className="flex items-center justify-between border-b border-slate-200/80 bg-slate-50/90 px-4 py-3">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
              </div>
              <div className="hidden sm:flex items-center gap-2 rounded-md border border-slate-200/80 bg-white px-3 py-1 text-[11px] font-medium text-slate-500">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                app.billsphere.io/dashboard/admin
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700">
                Live Preview
              </span>
            </div>

            {/* Dashboard interior */}
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Mini sidebar */}
              <div className="hidden lg:flex lg:col-span-3 flex-col border-r border-slate-100 bg-slate-50/50 p-4">
                <div className="flex items-center gap-2 pb-4 border-b border-slate-200/70">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-brand-600 text-xs font-bold text-white">
                    B
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-navy-900">BillSphere</p>
                    <p className="text-[10px] text-slate-500">Revenue Console</p>
                  </div>
                </div>
                <div className="mt-4 space-y-1 text-xs font-medium">
                  {[
                    { label: 'Overview', active: true },
                    { label: 'Invoices', active: false },
                    { label: 'Subscriptions', active: false },
                    { label: 'Businesses', active: false },
                    { label: 'Billing Plans', active: false },
                    { label: 'Credit Notes', active: false },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className={
                        item.active
                          ? 'flex items-center justify-between rounded-lg bg-brand-600 px-3 py-2 text-white shadow-sm'
                          : 'flex items-center justify-between rounded-lg px-3 py-2 text-slate-600'
                      }
                    >
                      <span>{item.label}</span>
                      {item.label === 'Invoices' && (
                        <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                          42
                        </span>
                      )}
                    </div>
                  ))}
                </div>
                <div className="mt-auto rounded-xl border border-brand-200/70 bg-gradient-to-br from-brand-50 to-white p-3">
                  <p className="text-[11px] font-semibold text-brand-800">
                    Automated Cycle
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-600">
                    Next batch runs in 4h 12m
                  </p>
                  <div className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold text-brand-700">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    <span>Scheduled</span>
                  </div>
                </div>
              </div>

              {/* Dashboard main panel */}
              <div className="p-4 sm:p-6 lg:col-span-9 space-y-5">
                {/* KPI cards */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-200/80 bg-white p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-500">
                        Monthly Revenue
                      </span>
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        <TrendingUp className="h-3 w-3" aria-hidden="true" />
                        +18.4%
                      </span>
                    </div>
                    <p className="mt-2 text-2xl font-bold tabular-nums tracking-tight text-navy-900">
                      ₹12,48,900
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      vs ₹10,54,800 last month
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200/80 bg-white p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-500">
                        Collection Rate
                      </span>
                      <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-700">
                        On Time
                      </span>
                    </div>
                    <p className="mt-2 text-2xl font-bold tabular-nums tracking-tight text-navy-900">
                      96.8%
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      342 of 353 invoices settled
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200/80 bg-gradient-to-br from-brand-50/70 to-white p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-brand-800">
                        Active Subscriptions
                      </span>
                      <ArrowUpRight
                        className="h-4 w-4 text-brand-600"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="mt-2 text-2xl font-bold tabular-nums tracking-tight text-navy-900">
                      1,284
                    </p>
                    <p className="mt-1 text-[11px] text-slate-600">
                      Across 64 business workspaces
                    </p>
                  </div>
                </div>

                {/* Revenue Trend Sparkline Card */}
                <div className="rounded-xl border border-slate-200/80 bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-navy-900">
                        Recurring Revenue Trajectory
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Last 6 billing cycles &middot; Automated renewals
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
                      <span className="h-2 w-2 rounded-full bg-brand-600" />
                      Collected
                    </div>
                  </div>
                  <div className="mt-3 h-28 w-full">
                    <svg
                      viewBox="0 0 600 120"
                      className="h-full w-full"
                      role="img"
                      aria-label="Upward revenue trend chart over six billing cycles"
                      preserveAspectRatio="none"
                    >
                      <defs>
                        <linearGradient
                          id="bs-hero-area"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="#2563EB"
                            stopOpacity="0.22"
                          />
                          <stop
                            offset="100%"
                            stopColor="#2563EB"
                            stopOpacity="0.01"
                          />
                        </linearGradient>
                      </defs>
                      <line
                        x1="0"
                        y1="30"
                        x2="600"
                        y2="30"
                        stroke="#E2E8F0"
                        strokeDasharray="4 4"
                      />
                      <line
                        x1="0"
                        y1="65"
                        x2="600"
                        y2="65"
                        stroke="#E2E8F0"
                        strokeDasharray="4 4"
                      />
                      <line
                        x1="0"
                        y1="100"
                        x2="600"
                        y2="100"
                        stroke="#E2E8F0"
                        strokeDasharray="4 4"
                      />
                      <path
                        d="M 0 96 C 70 88, 100 72, 160 68 C 220 64, 260 44, 320 48 C 380 52, 420 28, 490 24 C 540 21, 570 14, 600 10 L 600 120 L 0 120 Z"
                        fill="url(#bs-hero-area)"
                      />
                      <path
                        d="M 0 96 C 70 88, 100 72, 160 68 C 220 64, 260 44, 320 48 C 380 52, 420 28, 490 24 C 540 21, 570 14, 600 10"
                        fill="none"
                        stroke="#2563EB"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                      <circle cx="160" cy="68" r="4" fill="#FFFFFF" stroke="#2563EB" strokeWidth="2" />
                      <circle cx="320" cy="48" r="4" fill="#FFFFFF" stroke="#2563EB" strokeWidth="2" />
                      <circle cx="490" cy="24" r="4" fill="#FFFFFF" stroke="#2563EB" strokeWidth="2" />
                      <circle cx="600" cy="10" r="4.5" fill="#2563EB" />
                    </svg>
                  </div>
                </div>

                {/* Recent Invoices mini table */}
                <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
                    <p className="text-xs font-semibold text-navy-900">
                      Recent Invoices
                    </p>
                    <span className="text-[11px] font-medium text-brand-700">
                      Updated just now
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50/70 text-[11px] font-medium text-slate-500">
                        <tr>
                          <th scope="col" className="px-4 py-2">
                            Invoice
                          </th>
                          <th scope="col" className="px-4 py-2">
                            Business
                          </th>
                          <th scope="col" className="hidden sm:table-cell px-4 py-2">
                            Plan
                          </th>
                          <th scope="col" className="px-4 py-2 text-right">
                            Amount
                          </th>
                          <th scope="col" className="px-4 py-2 text-right">
                            Status
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {PREVIEW_INVOICES.map((inv) => (
                          <tr key={inv.id} className="hover:bg-slate-50/50">
                            <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] font-medium text-navy-800">
                              {inv.id}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 font-medium text-slate-700">
                              {inv.client}
                            </td>
                            <td className="hidden sm:table-cell whitespace-nowrap px-4 py-2.5 text-slate-500">
                              {inv.plan}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right font-semibold tabular-nums text-navy-900">
                              {inv.amount}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right">
                              <span
                                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${inv.badgeClass}`}
                              >
                                {inv.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
