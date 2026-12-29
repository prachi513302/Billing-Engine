'use client';

import React from 'react';
import Link from 'next/link';
import { Building2 } from 'lucide-react';
import { BusinessRegistrationForm } from './business-registration-form';

export function RegisterSelection() {
  return (
    <div className="w-full rounded-2xl border border-[#DBEAFE] bg-[#FFFFFF] p-7 sm:p-9 shadow-[0_12px_40px_-16px_rgba(37,99,235,0.16),0_2px_8px_-2px_rgba(37,99,235,0.06)]">
      {/* Header */}
      <div className="mb-6 space-y-2.5 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#2563EB]">
          <Building2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-[24px] sm:text-[28px] font-bold tracking-tight text-[#2563EB] leading-tight">
          Create Your Business Account
        </h1>
        <p className="text-sm leading-relaxed text-[#000000] max-w-md mx-auto">
          Enter your business details below to get started with BillSphere.
        </p>
      </div>

      {/* Divider */}
      <div className="mb-6 border-t border-[#DBEAFE]" />

      {/* Business Registration Form */}
      <BusinessRegistrationForm />

      {/* Sign In Link */}
      <p className="mt-6 text-center text-sm text-[#000000]">
        Already have an account?{' '}
        <Link
          href="/login"
          className="font-semibold text-[#2563EB] hover:text-[#1D4ED8] transition-colors"
        >
          Sign In
        </Link>
      </p>
    </div>
  );
}
