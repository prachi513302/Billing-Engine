'use client';

import React from 'react';
import {
  Building2,
  CreditCard,
  FileText,
  LayoutDashboard,
  Users,
} from 'lucide-react';
import { DashboardShell } from './dashboard-shell';

const navItems = [
  { label: 'Overview', active: true, icon: <LayoutDashboard className="h-4 w-4" /> },
  { label: 'Customers', icon: <Users className="h-4 w-4" /> },
  { label: 'Invoices', icon: <FileText className="h-4 w-4" /> },
  { label: 'Payments', icon: <CreditCard className="h-4 w-4" /> },
];

export function BusinessDashboard() {
  return (
    <DashboardShell
      allowedAccountType="BUSINESS"
      portalLabel="Business Workspace"
      badgeText="Business Account"
      navItems={navItems}
    >
      {(user) => (
        <>
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111827]">
              Business Dashboard
            </h1>
            <p className="text-sm text-[#6B7280]">
              Welcome back, <span className="font-semibold text-[#111827]">{user.fullName}</span>.
              {user.business ? ` Managing ${user.business.name}.` : ''}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Organization', value: user.business?.name ?? '—', icon: Building2 },
              { label: 'Customers', value: '—', icon: Users },
              { label: 'Invoices', value: '—', icon: FileText },
              { label: 'Payments', value: '—', icon: CreditCard },
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-5 shadow-[0_1px_3px_rgba(17,24,39,0.04)]"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-medium text-[#6B7280]">{card.label}</span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                    <card.icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <p className="text-lg font-bold text-[#111827] truncate">{card.value}</p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-6 shadow-[0_1px_3px_rgba(17,24,39,0.04)] space-y-4">
            <h2 className="text-base font-semibold text-[#111827]">Business Profile</h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
              <div className="rounded-xl bg-[#FAFCFF] border border-[#E5E7EB] p-4">
                <dt className="text-xs text-[#6B7280]">Owner Email</dt>
                <dd className="font-semibold text-[#111827] mt-1 truncate">{user.email}</dd>
              </div>
              <div className="rounded-xl bg-[#FAFCFF] border border-[#E5E7EB] p-4">
                <dt className="text-xs text-[#6B7280]">Business Type</dt>
                <dd className="font-semibold text-[#111827] mt-1">
                  {user.business?.businessType.replaceAll('_', ' ') ?? '—'}
                </dd>
              </div>
              <div className="rounded-xl bg-[#FAFCFF] border border-[#E5E7EB] p-4">
                <dt className="text-xs text-[#6B7280]">Role</dt>
                <dd className="font-semibold text-[#111827] mt-1">
                  {user.role.replaceAll('_', ' ')}
                </dd>
              </div>
              {user.business?.gstin && (
                <div className="rounded-xl bg-[#FAFCFF] border border-[#E5E7EB] p-4">
                  <dt className="text-xs text-[#6B7280]">GSTIN</dt>
                  <dd className="font-semibold text-[#111827] mt-1">{user.business.gstin}</dd>
                </div>
              )}
              {user.business &&
                [user.business.city, user.business.state, user.business.country].some(Boolean) && (
                <div className="rounded-xl bg-[#FAFCFF] border border-[#E5E7EB] p-4 sm:col-span-2">
                  <dt className="text-xs text-[#6B7280]">Location</dt>
                  <dd className="font-semibold text-[#111827] mt-1">
                    {[user.business.city, user.business.state, user.business.country]
                      .filter(Boolean)
                      .join(', ')}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </>
      )}
    </DashboardShell>
  );
}
