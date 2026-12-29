'use client';

import React from 'react';
import { Building2, Calendar, Globe, Mail, MapPin, Phone, User } from 'lucide-react';
import { formatDate } from '@/types/admin-dashboard.types';
import type { BusinessDetails } from '@/types/admin/admin-business.types';
import { BusinessStatusBadge } from './BusinessStatusBadge';

export function BusinessProfile({ business }: { business: BusinessDetails }) {
  const fields = [
    { label: 'Company Name', value: business.companyName, icon: Building2 },
    { label: 'Business Email', value: business.email, icon: Mail },
    { label: 'Phone Number', value: business.phone, icon: Phone },
    { label: 'Business Type', value: business.businessType.replace(/_/g, ' '), icon: Building2 },
    { label: 'Address', value: business.address || 'Not provided', icon: MapPin },
    { label: 'City', value: business.city || 'Not provided', icon: MapPin },
    { label: 'State', value: business.state || 'Not provided', icon: MapPin },
    { label: 'Country', value: business.country || 'Not provided', icon: Globe },
    { label: 'Postal Code', value: business.postalCode ?? 'Not provided', icon: MapPin },
    { label: 'GSTIN', value: business.gstin ?? 'Not provided', icon: Building2 },
    {
      label: 'Registration Date',
      value: formatDate(business.registrationDate),
      icon: Calendar,
    },
  ];

  return (
    <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 sm:p-6 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] space-y-5">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563EB] text-[#FFFFFF]">
            <Building2 className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#000000]">Business Profile</h2>
            <p className="text-xs text-[#000000]">Registered organization details</p>
          </div>
        </div>
        <BusinessStatusBadge status={business.status} />
      </div>

      <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {fields.map((field) => {
          const Icon = field.icon;
          return (
            <div
              key={field.label}
              className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 space-y-1"
            >
              <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#000000]">
                <Icon className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                {field.label}
              </dt>
              <dd className="text-sm font-medium text-[#000000] break-words">{field.value}</dd>
            </div>
          );
        })}
      </dl>

      {business.owner && (
        <div className="rounded-xl border border-[#DBEAFE] bg-[#EFF6FF]/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-[#FFFFFF]">
              <User className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#2563EB]">
                Primary Account Owner
              </p>
              <p className="text-sm font-bold text-[#000000]">{business.owner.fullName}</p>
            </div>
          </div>
          <div className="text-xs text-[#000000] space-y-0.5 sm:text-right">
            <p className="font-medium">{business.owner.email}</p>
            <p>{business.owner.phoneNumber}</p>
          </div>
        </div>
      )}
    </section>
  );
}
