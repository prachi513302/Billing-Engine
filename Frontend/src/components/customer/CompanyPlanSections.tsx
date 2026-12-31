'use client';

import React from 'react';
import { Check, Loader2 } from 'lucide-react';
import { PlanComparison } from '@/components/plans/PlanComparison';
import { formatPeriod, formatPlanMoney } from '@/components/plans/plan-format';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { usePurchaseCheckout } from '@/hooks/useCheckout';
import { useCompanyPlans } from '@/hooks/usePlanChange';
import type { CompanyPlans } from '@/types/plan-change.types';

/** One company: the customer's subscriptions with it, then what else it sells. */
function Company({ company }: { company: CompanyPlans }) {
  const slug = company.businessSlug ?? '';
  const checkout = usePurchaseCheckout(slug);

  return (
    <section aria-label={company.businessName} className="space-y-5 rounded-2xl border border-slate-200 p-5">
      <h3 className="text-lg font-bold text-slate-900">{company.businessName}</h3>

      {company.subscriptions.map((subscription) => (
        // Keyed by category, so the outcome message survives a change of purchase.
        <PlanComparison
          key={subscription.category ?? ''}
          owner={{ kind: 'customer', purchaseId: subscription.purchaseId, slug }}
        />
      ))}

      {company.message && <Alert variant="info">{company.message}</Alert>}
      {checkout.data && (
        <Alert
          variant={
            checkout.data.state === 'SUCCESS'
              ? 'success'
              : checkout.data.state === 'FAILED'
                ? 'error'
                : 'warning'
          }
        >
          {checkout.data.message}
        </Alert>
      )}
      {checkout.isError && <Alert variant="error">{extractAuthError(checkout.error).message}</Alert>}

      {company.otherPlans.length > 0 && (
        <>
          <h4 className="text-base font-bold text-slate-900">Other available plans</h4>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {company.otherPlans.map((plan) => (
              <Card key={plan.id} className="flex flex-col gap-3 p-5">
                <div>
                  {plan.category && (
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{plan.category}</p>
                  )}
                  <h5 className="text-base font-bold text-slate-900">{plan.name}</h5>
                  <p className="mt-2 text-2xl font-bold text-slate-900">
                    {formatPlanMoney(plan.price)}
                    <span className="text-sm font-normal text-slate-500"> / {formatPeriod(plan.periodMonths)}</span>
                  </p>
                  {plan.description && <p className="mt-1 text-sm text-slate-600">{plan.description}</p>}
                </div>
                <ul className="flex-1 space-y-1.5">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-sm text-slate-700">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <Button
                  size="sm"
                  disabled={!company.available || !slug || checkout.isPending}
                  isLoading={checkout.isPending && checkout.variables === plan.id}
                  onClick={() => checkout.mutate(plan.id)}
                >
                  Buy
                </Button>
              </Card>
            ))}
          </div>
        </>
      )}

      {company.subscriptions.length === 0 && company.otherPlans.length === 0 && !company.message && (
        <p className="text-sm text-slate-600">This company has no plans to buy right now.</p>
      )}
    </section>
  );
}

export function CompanyPlanSections() {
  const companies = useCompanyPlans();

  if (companies.isLoading) {
    return (
      <div className="flex justify-center py-12" role="status" aria-label="Loading plans">
        <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" aria-hidden="true" />
      </div>
    );
  }
  if (companies.isError || !companies.data) {
    return <Alert variant="error">{extractAuthError(companies.error).message}</Alert>;
  }
  if (companies.data.length === 0) {
    return <Alert variant="info">Plans from companies you register or buy with will appear here.</Alert>;
  }
  return (
    <div className="space-y-6">
      {companies.data.map((company) => (
        <Company key={company.businessId} company={company} />
      ))}
    </div>
  );
}
