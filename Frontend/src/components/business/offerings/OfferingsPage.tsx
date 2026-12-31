'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useMutation } from '@tanstack/react-query';
import { Check, Loader2, Plus, Search } from 'lucide-react';
import { InvoicePagination } from '@/components/invoices/InvoicePagination';
import { cleanFeature } from '@/components/storefront/format';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Badge, Card } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { useOfferings, useRefreshOfferings } from '@/hooks/business/useOfferings';
import { offeringImageUrl, offeringService } from '@/services/business/offering.service';
import type { Offering, OfferingSection, OfferingStatus } from '@/types/business/offering.types';
import { formatShortDate } from '@/utils/business/format';
import { Modal } from './Modal';
import { OfferingFormDialog } from './OfferingFormDialog';
import { SECTIONS } from './sections';

type Action = { offering: Offering; kind: 'delete' | 'archive' };

export function OfferingsPage({ section }: { section: OfferingSection }) {
  const config = SECTIONS[section];
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<OfferingStatus | ''>('');
  const [page, setPage] = useState(1);
  // undefined: closed; null: adding.
  const [editing, setEditing] = useState<Offering | null | undefined>(undefined);
  const [confirming, setConfirming] = useState<Action | null>(null);
  const [toast, setToast] = useState('');

  const list = useOfferings(section, { search, status, page });
  const refresh = useRefreshOfferings();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchInput.trim() !== search) {
        setSearch(searchInput.trim());
        setPage(1);
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [search, searchInput]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Removing the last row of a page would otherwise leave an empty page.
  const totalPages = list.data?.pagination.totalPages;
  useEffect(() => {
    if (totalPages && page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const changeStatus = useMutation({
    mutationFn: (input: { id: string; status: OfferingStatus }) =>
      offeringService.setStatus(section, input.id, input.status),
    onSuccess: (saved) => setToast(`"${saved.name}" is now ${saved.status.toLowerCase()}.`),
    onSettled: () => refresh(),
  });

  const confirm = useMutation({
    mutationFn: async ({ offering, kind }: Action) => {
      if (kind === 'delete') return offeringService.remove(section, offering.id);
      await offeringService.setStatus(section, offering.id, 'ARCHIVED');
      return 'Offering archived.';
    },
    onSuccess: (message) => {
      setConfirming(null);
      setToast(message);
    },
    onSettled: () => refresh(),
  });

  const closeConfirm = useCallback(() => setConfirming(null), []);
  const closeForm = useCallback(() => setEditing(undefined), []);
  const canEdit = list.data?.canEdit ?? false;
  const filtered = Boolean(search || status);

  return (
    <div className="space-y-6">
      <nav aria-label="Offering types" className="flex gap-1 overflow-x-auto border-b border-slate-200">
        {Object.values(SECTIONS).map((item) => (
          <Link
            key={item.section}
            href={item.href}
            aria-current={item.section === section ? 'page' : undefined}
            className={cn(
              '-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold',
              item.section === section
                ? 'border-[#2563EB] text-[#2563EB]'
                : 'border-transparent text-slate-500 hover:text-slate-800',
            )}
          >
            {item.tab}
          </Link>
        ))}
      </nav>

      {toast && <Alert variant="success">{toast}</Alert>}
      {changeStatus.isError && (
        <Alert variant="error">{extractAuthError(changeStatus.error).message}</Alert>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">{config.title}</h2>
          <p className="mt-1 text-sm text-slate-600">{config.subtitle}</p>
        </div>
        {canEdit && (
          <Button onClick={() => setEditing(null)}>
            <Plus className="h-4 w-4" /> {config.addLabel}
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="flex-1">
          <Input
            aria-label="Search"
            placeholder="Search by name or description"
            leftIcon={<Search className="h-4 w-4" />}
            value={searchInput}
            maxLength={100}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
        <div className="sm:w-48">
          <Select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as OfferingStatus | '');
              setPage(1);
            }}
            options={[
              { value: '', label: 'All current' },
              { value: 'ACTIVE', label: 'Active' },
              { value: 'INACTIVE', label: 'Inactive' },
              { value: 'ARCHIVED', label: 'Archived' },
            ]}
          />
        </div>
      </div>

      {list.isError ? (
        <div className="space-y-3">
          <Alert variant="error">{extractAuthError(list.error).message}</Alert>
          <Button variant="outline" size="sm" onClick={() => void list.refetch()}>
            Try again
          </Button>
        </div>
      ) : !list.data ? (
        <div className="flex justify-center py-16" role="status" aria-label="Loading">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" aria-hidden="true" />
        </div>
      ) : list.data.items.length === 0 ? (
        <Card className="p-10 text-center text-sm text-slate-500">
          {filtered ? 'Nothing matches your search.' : `No ${config.noun}s yet.`}
        </Card>
      ) : (
        <div className="space-y-5">
          <ul className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {list.data.items.map((item) => (
              <li key={item.id}>
                <Card className="flex h-full flex-col overflow-hidden">
                  {item.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={offeringImageUrl(item.imageUrl)} alt="" className="h-36 w-full object-cover" />
                  )}
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="break-words text-lg font-bold text-slate-900">{item.name}</h3>
                      <Badge
                        variant={
                          item.status === 'ACTIVE'
                            ? 'emerald'
                            : item.status === 'INACTIVE'
                              ? 'amber'
                              : 'slate'
                        }
                      >
                        {item.status.charAt(0) + item.status.slice(1).toLowerCase()}
                      </Badge>
                    </div>
                    {item.category && (
                      <p className="mt-1 text-sm font-semibold text-[#1D4ED8]">{item.category}</p>
                    )}

                    <div className="mt-4 rounded-xl border border-brand-100 bg-brand-50 px-4 py-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                        {config.summaryHeading}
                      </p>
                      <p className="mt-1 text-base font-bold text-slate-900">{config.summary(item)}</p>
                    </div>

                    {item.description && (
                      <p className="mt-4 line-clamp-3 text-sm leading-relaxed text-slate-700">
                        {item.description}
                      </p>
                    )}

                    {item.features.length > 0 && (
                      <ul className="mt-4 space-y-2 text-sm text-slate-800">
                        {item.features.slice(0, 5).map((feature, index) => (
                          <li key={`${item.id}-${index}`} className="flex items-start gap-2">
                            <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" aria-hidden="true" />
                            <span className="break-words">{cleanFeature(feature)}</span>
                          </li>
                        ))}
                        {item.features.length > 5 && (
                          <li className="pl-6 text-sm font-medium text-slate-600">
                            + {item.features.length - 5} more
                          </li>
                        )}
                      </ul>
                    )}

                    <div className="mt-auto pt-5">
                      <p className="text-xs text-slate-600">Created {formatShortDate(item.createdAt)}</p>
                      <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-200 pt-3">
                        {!canEdit ? (
                          <span className="text-sm text-slate-600">View only</span>
                        ) : item.status === 'ARCHIVED' ? (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={changeStatus.isPending}
                            onClick={() => changeStatus.mutate({ id: item.id, status: 'INACTIVE' })}
                          >
                            Restore
                          </Button>
                        ) : (
                          <>
                            <Button variant="outline" size="sm" onClick={() => setEditing(item)}>
                              Edit
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={changeStatus.isPending}
                              onClick={() =>
                                changeStatus.mutate({
                                  id: item.id,
                                  status: item.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
                                })
                              }
                            >
                              {item.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                confirm.reset();
                                setConfirming({ offering: item, kind: 'archive' });
                              }}
                            >
                              Archive
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-red-700"
                              onClick={() => {
                                confirm.reset();
                                setConfirming({ offering: item, kind: 'delete' });
                              }}
                            >
                              Delete
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
          <Card>
            <InvoicePagination
              pagination={list.data.pagination}
              onPageChange={setPage}
              itemLabel={`${config.noun}s`}
            />
          </Card>
        </div>
      )}

      {editing !== undefined && (
        <OfferingFormDialog
          config={config}
          offering={editing}
          categories={list.data?.categories ?? []}
          onClose={closeForm}
          onSaved={(message) => {
            closeForm();
            setToast(message);
          }}
        />
      )}

      {confirming && (
        <Modal
          title={confirming.kind === 'delete' ? 'Delete offering' : 'Archive offering'}
          busy={confirm.isPending}
          onClose={closeConfirm}
        >
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              {confirming.kind === 'delete'
                ? `Permanently delete "${confirming.offering.name}"? If it has customer records, it is archived instead.`
                : `Archive "${confirming.offering.name}"? You can restore it from the Archived filter.`}
            </p>
            {confirm.isError && (
              <Alert variant="error">{extractAuthError(confirm.error).message}</Alert>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" disabled={confirm.isPending} onClick={closeConfirm}>
                Cancel
              </Button>
              <Button
                variant={confirming.kind === 'delete' ? 'danger' : 'primary'}
                size="sm"
                isLoading={confirm.isPending}
                onClick={() => confirm.mutate(confirming)}
              >
                {confirming.kind === 'delete' ? 'Delete' : 'Archive'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
