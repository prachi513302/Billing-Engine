import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { AuthLayout } from '@/features/auth/components/auth-layout';
import { LoginForm } from '@/features/auth/components/login-form';

export const metadata: Metadata = {
  title: 'Sign In',
  description: 'Sign in to your BillSphere Business or Customer account.',
};

export default function LoginPage() {
  return (
    <AuthLayout
      maxWidthClass="max-w-[480px]"
      headline="Modern billing infrastructure for growing teams."
      description="Automate invoices, manage customer subscriptions, and track every payment from one unified workspace."
    >
      <Suspense
        fallback={
          <div className="w-full rounded-2xl border border-[#DBEAFE] bg-[#FFFFFF] p-9 text-center text-sm text-[#000000]">
            Loading sign in...
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </AuthLayout>
  );
}
