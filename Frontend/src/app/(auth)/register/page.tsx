import type { Metadata } from 'next';
import { AuthLayout } from '@/features/auth/components/auth-layout';
import { RegisterSelection } from '@/features/auth/components/register-selection';

export const metadata: Metadata = {
  title: 'Register Business Account',
  description: 'Create your business account on BillSphere.',
};

export default function RegisterPage() {
  return (
    <AuthLayout
      maxWidthClass="max-w-[500px]"
      badge="Start in Minutes"
      headline="Scale your billing with clarity and confidence."
      description="Create your business account on BillSphere to manage invoices, subscriptions, and payments in one place."
    >
      <RegisterSelection />
    </AuthLayout>
  );
}
