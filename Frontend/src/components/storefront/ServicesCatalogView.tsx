'use client';

import { useEffect, useState } from 'react';
import { Loader2, Search, Sparkles, X } from 'lucide-react';
import { cn } from '@/components/ui/cn';
import { useStorefrontServices } from '@/hooks/useStorefront';
import type { PublicOffering, StorefrontServicesData } from '@/types/storefront.types';
import { OFFERING_GRID } from './layout-parts';
import { OfferingDetailModal } from './OfferingDetailModal';
import { StorefrontOfferingCard } from './StorefrontOfferingCard';

const TYPE_TABS = [
  { value: 'ALL', label: 'All Offerings' },
  { value: 'FREE_TRIAL', label: '14-Day Free Trial' },
  { value: 'ONE_TIME', label: 'One-Time Payment' },
] as const;

export function ServicesCatalogView({
  slug,
  initialData,
}: {
  slug: string;
  initialData: StorefrontServicesData;
}) {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedType, setSelectedType] = useState<'ALL' | 'FREE_TRIAL' | 'ONE_TIME'>('ALL');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [activeOffering, setActiveOffering] = useState<PublicOffering | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const query = useStorefrontServices(
    slug,
    {
      search: debouncedSearch || undefined,
      category: selectedCategory || undefined,
      type: selectedType,
      limit: 50,
    },
    initialData,
  );

  const items = query.data?.items ?? [];
  const categories = query.data?.categories ?? initialData.categories;
  const hasFilters = Boolean(debouncedSearch || selectedCategory || selectedType !== 'ALL');

  const clearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setSelectedCategory('');
    setSelectedType('ALL');
  };

  return (
    <div className="space-y-8">
      {/* Search & Filters */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search products or services..."
              aria-label="Search products or services"
              className="block h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-10 text-sm text-navy-900 placeholder:text-slate-400 transition-colors focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-600/25"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setDebouncedSearch('');
                }}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter by offering type">
            {TYPE_TABS.map((tab) => {
              const active = selectedType === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedType(tab.value)}
                  className={cn(
                    'inline-flex h-9 items-center rounded-xl px-3.5 text-xs font-semibold transition-colors sm:text-sm',
                    active
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-navy-900',
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {categories.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 mr-1">
              Category:
            </span>
            <button
              type="button"
              onClick={() => setSelectedCategory('')}
              className={cn(
                'rounded-full px-3 py-1 text-xs font-medium transition-colors',
                !selectedCategory
                  ? 'bg-navy-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80',
              )}
            >
              All
            </button>
            {categories.map((cat) => {
              const active = selectedCategory.toLowerCase() === cat.toLowerCase();
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(active ? '' : cat)}
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-medium transition-colors',
                    active
                      ? 'bg-navy-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80',
                  )}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Results */}
      {query.isFetching && !query.data ? (
        <div className="flex justify-center py-20" role="status" aria-label="Loading offerings">
          <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-16 text-center">
          <Sparkles className="mx-auto h-9 w-9 text-slate-400" aria-hidden="true" />
          <h2 className="mt-4 text-lg font-bold text-navy-900">
            {hasFilters ? 'No matching offerings found' : 'No published offerings yet'}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            {hasFilters
              ? 'Try adjusting your search query or clearing your active filters.'
              : 'This business has not published any products or services yet. Please check back soon.'}
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 inline-flex h-10 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-navy-800 transition-colors hover:bg-slate-50"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className={OFFERING_GRID}>
          {items.map((item) => (
            <StorefrontOfferingCard
              key={item.id}
              slug={slug}
              offering={item}
              onViewDetails={setActiveOffering}
            />
          ))}
        </div>
      )}

      <OfferingDetailModal
        slug={slug}
        offering={activeOffering}
        onClose={() => setActiveOffering(null)}
      />
    </div>
  );
}
