'use client';

import React from 'react';
import { AlertCircle, Calendar, CheckCircle2, History, User } from 'lucide-react';
import {
  formatDateTime,
  type BusinessRegistrationHistory,
} from '@/types/admin/admin-business.types';

export interface RegistrationHistoryProps {
  history: BusinessRegistrationHistory | undefined;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
}

export function RegistrationHistory({
  history,
  isLoading,
  isError,
  errorMessage,
}: RegistrationHistoryProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 sm:p-6 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] space-y-5">
      <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563EB] text-[#FFFFFF]">
          <History className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-bold text-[#000000]">Registration History</h2>
          <p className="text-xs text-[#000000]">Account onboarding and status timeline</p>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <div className="h-20 rounded-xl bg-slate-100 animate-pulse" />
          <div className="h-24 rounded-xl bg-slate-100 animate-pulse" />
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <span>{errorMessage || 'Failed to load registration history.'}</span>
        </div>
      ) : !history ? (
        <p className="text-sm text-[#000000]">No registration history available.</p>
      ) : (
        <div className="space-y-5">
          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 space-y-1">
              <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#000000]">
                <Calendar className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                Business Registration Date
              </dt>
              <dd className="text-sm font-bold text-[#000000]">
                {formatDateTime(history.businessRegistrationDate)}
              </dd>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 space-y-1">
              <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#000000]">
                <Calendar className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                Account Creation Date
              </dt>
              <dd className="text-sm font-bold text-[#000000]">
                {history.accountCreationDate
                  ? formatDateTime(history.accountCreationDate)
                  : '—'}
              </dd>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 space-y-1">
              <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#000000]">
                <User className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                Registered By
              </dt>
              <dd className="text-sm font-bold text-[#000000] truncate">
                {history.ownerName ?? '—'}
              </dd>
              {history.ownerEmail && (
                <dd className="text-[11px] text-[#000000] truncate">{history.ownerEmail}</dd>
              )}
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 space-y-1">
              <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#000000]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                Auth &amp; Verification
              </dt>
              <dd className="text-sm font-bold text-[#000000]">
                {history.authProvider ?? 'LOCAL'} &middot;{' '}
                {history.isEmailVerified ? 'Verified' : 'Unverified'}
              </dd>
            </div>
          </dl>

          {history.events.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#000000]">
                Registration &amp; Status Events
              </h3>
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100 bg-slate-50/40">
                {history.events.map((event) => (
                  <li
                    key={event.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-4 py-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-semibold text-[#000000]">{event.description}</p>
                      {event.performedBy && (
                        <p className="text-[#000000]">By: {event.performedBy}</p>
                      )}
                    </div>
                    <span className="font-medium text-[#000000] shrink-0">
                      {formatDateTime(event.occurredAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
