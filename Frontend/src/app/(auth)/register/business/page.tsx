import type { Metadata } from 'next';
import { AuthShell } from '@/features/auth/components/auth-shell';
import { BusinessRegisterForm } from '@/features/auth/components/business-register-form';
import { fetchPublicPlansServer } from '@/lib/public-plans-server';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Business Registration',
  description: 'Register your business on BillSphere.',
};

interface BusinessRegisterPageProps {
  searchParams: Promise<{ plan?: string; billing?: string }>;
}

export default async function BusinessRegisterPage({
  searchParams,
}: BusinessRegisterPageProps) {
  const params = await searchParams;
  const selectedPlan = params.plan?.trim().toLowerCase() || undefined;
  const rawBilling = params.billing?.toLowerCase();
  const selectedBilling =
    rawBilling === 'monthly' || rawBilling === 'annual'
      ? rawBilling
      : undefined;
  const initialPlans = selectedPlan ? await fetchPublicPlansServer() : undefined;

  return (
    <AuthShell
      maxWidthClass="max-w-3xl"
      headerAction={{
        prompt: 'Already have an account?',
        label: 'Sign in',
        href: '/login',
      }}
    >
      <BusinessRegisterForm
        selectedPlan={selectedPlan}
        selectedBilling={selectedBilling}
        initialPlans={initialPlans}
      />
    </AuthShell>
  );
}
