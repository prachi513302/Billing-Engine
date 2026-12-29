'use client';

import { useMemo, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '@/components/ui/cn';

const CATEGORIES = [
  'All',
  'General',
  'Billing & Invoices',
  'Subscriptions',
  'GST & Security',
  'Portals',
] as const;

type Category = (typeof CATEGORIES)[number];

interface FAQItem {
  category: Exclude<Category, 'All'>;
  question: string;
  answer: string;
}

const FAQ_ITEMS: readonly FAQItem[] = [
  {
    category: 'General',
    question: 'What is BillSphere and who is it built for?',
    answer:
      'BillSphere is a commercial Billing Engine as a Service designed for SaaS companies, agencies, and service businesses that want automated invoicing, recurring subscription lifecycle tracking, credit notes, and tax-ready reporting in one platform.',
  },
  {
    category: 'General',
    question: 'How quickly can my business get started?',
    answer:
      'You can register your Business workspace in just a few minutes, define your billing plans, and begin inviting customers right away—no custom billing backend required.',
  },
  {
    category: 'General',
    question: 'Can I switch between billing plans later?',
    answer:
      'Yes. You can upgrade or switch between active BillSphere plans anytime as your customer count and recurring invoice volume grow.',
  },
  {
    category: 'Billing & Invoices',
    question: 'What invoice statuses does BillSphere track?',
    answer:
      'BillSphere tracks invoices across Draft, Issued, Unpaid, Partially Paid, Paid, Overdue, and Cancelled buckets so your team always has a clear snapshot of receivables.',
  },
  {
    category: 'Billing & Invoices',
    question: 'Does BillSphere generate downloadable PDF invoices?',
    answer:
      'Yes. Every issued invoice generates a formatted PDF with line items, subtotal, tax breakdown, and payment status ready for download or email delivery.',
  },
  {
    category: 'Billing & Invoices',
    question: 'How do credit notes and invoice adjustments work?',
    answer:
      'Authorized users can issue credit notes directly linked to existing invoices, ensuring adjustments stay transparent, traceable, and accurately reflected in your billing history.',
  },
  {
    category: 'Subscriptions',
    question: 'Can I manage both monthly and annual billing cycles?',
    answer:
      'Yes. Define plans with monthly or annual intervals, track active subscriptions, review upcoming renewals, and manage pending or expired plans cleanly.',
  },
  {
    category: 'Subscriptions',
    question: 'What happens when a customer upgrades or cancels a plan?',
    answer:
      'Plan changes and cancellations are recorded with complete subscription history logs so both your team and your customer can review every transition.',
  },
  {
    category: 'Subscriptions',
    question: 'Does BillSphere notify teams about upcoming renewals?',
    answer:
      'Dedicated Renewals and Cancellations views highlight upcoming subscription events so finance and operations teams can stay proactive.',
  },
  {
    category: 'GST & Security',
    question: 'Does BillSphere support GSTIN validation and tax computation?',
    answer:
      'Yes. Business registration validates GSTIN formatting, and generated invoices include structured GST breakdowns ready for internal reconciliation and audits.',
  },
  {
    category: 'GST & Security',
    question: 'How does BillSphere protect account access and billing records?',
    answer:
      'BillSphere enforces role-based access control across Super Admin, Business, and Customer accounts using secure authentication, refresh sessions, and strict validation.',
  },
  {
    category: 'GST & Security',
    question: 'Are customer invitations verified before signup?',
    answer:
      'Yes. Customers onboarded via invitation links have their token verified against the inviting business, ensuring only authorized recipients can register into that workspace.',
  },
  {
    category: 'Portals',
    question: 'What is the difference between Super Admin, Business, and Customer portals?',
    answer:
      'Super Admins oversee onboarded businesses, global plans, invoices, and subscriptions. Businesses manage their own customers and billing cycles. Customers view their subscriptions, statuses, and PDF invoices.',
  },
  {
    category: 'Portals',
    question: 'Can existing users sign in from the public website?',
    answer:
      'Yes. Click Sign In in the top navigation bar at any time to reach the BillSphere authentication portal and get routed straight to your role dashboard.',
  },
];

export function FAQBrowser() {
  const [selectedCategory, setSelectedCategory] = useState<Category>('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      const matchesCategory =
        selectedCategory === 'All' || item.category === selectedCategory;
      const matchesQuery =
        !q ||
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [selectedCategory, query]);

  return (
    <div className="mx-auto w-full max-w-4xl">
      {/* Search box */}
      <div className="relative">
        <label htmlFor="faq-search" className="sr-only">
          Search frequently asked questions
        </label>
        <Search
          className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          id="faq-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search invoices, GST, subscriptions, security..."
          className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-4 text-sm text-navy-900 shadow-sm placeholder:text-slate-400 focus-visible:border-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/35"
        />
      </div>

      {/* Category filter pills */}
      <div
        role="group"
        aria-label="FAQ categories"
        className="mt-5 flex flex-wrap items-center gap-2"
      >
        {CATEGORIES.map((category) => {
          const active = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              aria-pressed={active}
              className={cn(
                'relative rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40',
                active
                  ? 'text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-brand-200 hover:text-brand-700',
              )}
            >
              {active && (
                <motion.span
                  layoutId="faq-category-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-brand-600 shadow-sm"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10">{category}</span>
            </button>
          );
        })}
      </div>

      {/* Results count */}
      <p
        aria-live="polite"
        className="mt-6 text-xs font-medium text-slate-500"
      >
        Showing {filtered.length} {filtered.length === 1 ? 'question' : 'questions'}
        {selectedCategory !== 'All' ? ` in ${selectedCategory}` : ''}
      </p>

      {/* Accordion list */}
      {filtered.length > 0 ? (
        <div className="mt-4 space-y-3">
          {filtered.map((item) => (
            <details
              key={item.question}
              className="group rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors open:border-brand-200 open:shadow-[0_10px_28px_-16px_rgba(37,99,235,0.18)]"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-left text-sm font-semibold text-navy-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600/40 rounded-2xl sm:px-6 sm:py-5 sm:text-[15px] [&::-webkit-details-marker]:hidden">
                <span className="flex items-center gap-3 min-w-0">
                  <ChevronDown
                    className="h-4 w-4 shrink-0 -rotate-90 text-brand-600 transition-transform duration-200 group-open:rotate-0"
                    aria-hidden="true"
                  />
                  <span>{item.question}</span>
                </span>
                <span className="hidden shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 sm:inline-flex">
                  {item.category}
                </span>
              </summary>
              <div className="px-5 pb-5 pl-12 text-sm leading-relaxed text-slate-600 sm:px-6 sm:pb-6 sm:pl-[52px]">
                {item.answer}
              </div>
            </details>
          ))}
        </div>
      ) : (
        <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-10 text-center">
          <p className="text-sm font-semibold text-navy-900">
            No matching questions found
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Try clearing your search or selecting a different category.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSelectedCategory('All');
            }}
            className="mt-4 inline-flex h-9 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-navy-800 hover:bg-slate-50"
          >
            Reset filters
          </button>
        </div>
      )}
    </div>
  );
}
