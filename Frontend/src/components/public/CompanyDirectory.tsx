'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Loader2, MapPin, Search } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useCompanies } from '@/hooks/use-companies';
import type { DirectoryCompany } from '@/types/storefront.types';
import { CompanyLogo } from './CompanyLogo';

const PLAN_LABELS = [
  ['SUBSCRIPTION', 'Subscription'],
  ['FREE_TRIAL', 'Free trial'],
  ['ONE_TIME', 'One-time'],
] as const;

export function CompanyDirectory() {
  const [search, setSearch] = useState('');
  const companies = useCompanies();
  const term = search.trim().toLowerCase();
  const visible = (companies.data ?? []).filter((company) =>
    [company.name, company.city, ...company.plans.flatMap((p) => [p.name, p.category])].some(
      (value) => (value ?? '').toLowerCase().includes(term),
    ),
  );

  return (
    <section className="bg-slate-50/70 py-12">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <label className="relative mx-auto block max-w-xl">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by company, city, plan or category"
            aria-label="Search companies"
            className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-4 text-sm text-navy-900 shadow-card focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
          />
        </label>

        {companies.isLoading ? (
          <div className="flex justify-center py-16" role="status" aria-label="Loading companies">
            <Loader2 className="h-6 w-6 animate-spin text-brand-600" aria-hidden="true" />
          </div>
        ) : companies.isError ? (
          <div className="mx-auto mt-8 max-w-xl space-y-3">
            <Alert variant="error">The company list could not be loaded.</Alert>
            <Button variant="outline" size="sm" onClick={() => void companies.refetch()}>
              Try again
            </Button>
          </div>
        ) : visible.length === 0 ? (
          <p className="py-16 text-center text-sm text-slate-600">
            {term ? 'No companies match your search.' : 'No companies are listed yet.'}
          </p>
        ) : (
          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((company) => (
              <CompanyCard key={company.slug} company={company} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function CompanyCard({ company }: { company: DirectoryCompany }) {
  return (
    <Link
      href={`/store/${company.slug}/pricing`}
      className="group flex flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-card transition hover:-translate-y-1 hover:border-brand-200 hover:shadow-card-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
    >
      <div className="flex items-center gap-4">
        <CompanyLogo company={company} />
        <div className="min-w-0">
          <h2 className="truncate text-lg font-bold text-navy-900">{company.name}</h2>
          {company.city && (
            <p className="flex items-center gap-1 text-xs text-slate-500">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {company.city}
            </p>
          )}
        </div>
      </div>

      {company.tagline && <p className="mt-4 line-clamp-2 text-sm text-slate-600">{company.tagline}</p>}

      <div className="mt-4 flex flex-wrap gap-2">
        {company.plans.length === 0 ? (
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-500">
            No plans published yet
          </span>
        ) : (
          PLAN_LABELS.map(([type, label]) => {
            const count = company.plans.filter((p) => p.type === type).length;
            return count ? (
              <span key={type} className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
                {count} {label}
              </span>
            ) : null;
          })
        )}
      </div>

      <span className="mt-auto flex items-center gap-1.5 pt-6 text-sm font-semibold text-brand-600">
        View plans
        <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" aria-hidden="true" />
      </span>
    </Link>
  );
}
