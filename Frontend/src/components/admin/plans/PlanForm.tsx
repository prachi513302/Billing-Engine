'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  Gauge,
  IndianRupee,
  Info,
  Loader2,
  Save,
  SlidersHorizontal,
} from 'lucide-react';
import { cn } from '@/components/ui/cn';
import {
  BUSINESS_CATEGORY_OPTIONS,
  DEFAULT_PLAN_FEATURES,
  PLAN_FEATURE_DEFINITIONS,
  type BusinessCategory,
  type Plan,
  type PlanFeatureKey,
  type PlanFeatures,
  type PlanPayload,
  type PlanStatus,
} from '@/types/admin/admin-plan.types';

export interface PlanFormProps {
  mode: 'create' | 'edit';
  initialPlan?: Plan;
  isSubmitting: boolean;
  serverError?: string | null;
  onSubmit: (payload: PlanPayload) => void;
}

interface LimitInputProps {
  id: string;
  label: string;
  value: string;
  unlimited: boolean;
  suffix?: string;
  placeholder: string;
  onValueChange: (val: string) => void;
  onUnlimitedChange: (unlimited: boolean) => void;
  error?: string;
}

function LimitInput({
  id,
  label,
  value,
  unlimited,
  suffix,
  placeholder,
  onValueChange,
  onUnlimitedChange,
  error,
}: LimitInputProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-semibold text-[#000000]">
          {label}
        </label>
        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={unlimited}
            onChange={(e) => onUnlimitedChange(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-[#2563EB] accent-[#2563EB]"
          />
          <span>Unlimited</span>
        </label>
      </div>
      <div className="relative">
        <input
          id={id}
          type="number"
          min={1}
          step={1}
          disabled={unlimited}
          value={unlimited ? '' : value}
          onChange={(e) => onValueChange(e.target.value)}
          placeholder={unlimited ? 'Unlimited' : placeholder}
          className="block h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3.5 text-sm text-[#000000] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
        />
        {suffix && !unlimited && (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-500">
            {suffix}
          </span>
        )}
      </div>
      {error && <p className="text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}

export function PlanForm({
  mode,
  initialPlan,
  isSubmitting,
  serverError,
  onSubmit,
}: PlanFormProps) {
  const [name, setName] = useState(initialPlan?.name ?? '');
  const [displayName, setDisplayName] = useState(initialPlan?.displayName ?? '');
  const [description, setDescription] = useState(initialPlan?.description ?? '');
  const [businessCategory, setBusinessCategory] = useState<BusinessCategory>(
    initialPlan?.businessCategory ?? 'ALL',
  );
  const [status, setStatus] = useState<PlanStatus>(initialPlan?.status ?? 'ACTIVE');

  const [monthlyPrice, setMonthlyPrice] = useState(
    initialPlan ? String(initialPlan.monthlyPrice) : '',
  );
  const [annualPrice, setAnnualPrice] = useState(
    initialPlan ? String(initialPlan.annualPrice) : '',
  );
  const [currency, setCurrency] = useState(initialPlan?.currency ?? 'INR');
  const [allowMonthly, setAllowMonthly] = useState(initialPlan?.allowMonthly ?? true);
  const [allowAnnual, setAllowAnnual] = useState(initialPlan?.allowAnnual ?? true);
  const [trialDays, setTrialDays] = useState(initialPlan ? String(initialPlan.trialDays) : '0');

  const [maxUsers, setMaxUsers] = useState(
    initialPlan?.maxUsers != null ? String(initialPlan.maxUsers) : '',
  );
  const [maxUsersUnlimited, setMaxUsersUnlimited] = useState(
    initialPlan ? initialPlan.maxUsers === null : false,
  );
  const [maxClients, setMaxClients] = useState(
    initialPlan?.maxClients != null ? String(initialPlan.maxClients) : '',
  );
  const [maxClientsUnlimited, setMaxClientsUnlimited] = useState(
    initialPlan ? initialPlan.maxClients === null : false,
  );
  const [maxInvoices, setMaxInvoices] = useState(
    initialPlan?.maxInvoices != null ? String(initialPlan.maxInvoices) : '',
  );
  const [maxInvoicesUnlimited, setMaxInvoicesUnlimited] = useState(
    initialPlan ? initialPlan.maxInvoices === null : false,
  );
  const [maxStorageMb, setMaxStorageMb] = useState(
    initialPlan?.maxStorageMb != null ? String(initialPlan.maxStorageMb) : '',
  );
  const [maxStorageUnlimited, setMaxStorageUnlimited] = useState(
    initialPlan ? initialPlan.maxStorageMb === null : true,
  );

  const [features, setFeatures] = useState<PlanFeatures>(
    initialPlan?.features ?? { ...DEFAULT_PLAN_FEATURES },
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  const toggleFeature = (key: PlanFeatureKey) => {
    setFeatures((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (name.trim().length < 2) nextErrors.name = 'Plan name must be at least 2 characters.';
    if (displayName.trim().length < 2) {
      nextErrors.displayName = 'Display name must be at least 2 characters.';
    }
    if (!allowMonthly && !allowAnnual) {
      nextErrors.billingCycles = 'Enable at least one billing cycle (Monthly or Annual).';
    }

    const monthlyNum = Number(monthlyPrice || 0);
    const annualNum = Number(annualPrice || 0);
    const trialNum = Number(trialDays || 0);

    if (!Number.isFinite(monthlyNum) || monthlyNum < 0) {
      nextErrors.monthlyPrice = 'Enter a valid non-negative monthly price.';
    }
    if (!Number.isFinite(annualNum) || annualNum < 0) {
      nextErrors.annualPrice = 'Enter a valid non-negative annual price.';
    }
    if (!Number.isInteger(trialNum) || trialNum < 0 || trialNum > 365) {
      nextErrors.trialDays = 'Trial period must be between 0 and 365 days.';
    }

    const parseLimit = (val: string, unlimited: boolean, field: string): number | null => {
      if (unlimited) return null;
      const n = Number(val);
      if (!val || !Number.isInteger(n) || n < 1) {
        nextErrors[field] = 'Enter a whole number ≥ 1 or mark as Unlimited.';
        return null;
      }
      return n;
    };

    const parsedUsers = parseLimit(maxUsers, maxUsersUnlimited, 'maxUsers');
    const parsedClients = parseLimit(maxClients, maxClientsUnlimited, 'maxClients');
    const parsedInvoices = parseLimit(maxInvoices, maxInvoicesUnlimited, 'maxInvoices');
    const parsedStorage = parseLimit(maxStorageMb, maxStorageUnlimited, 'maxStorageMb');

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    onSubmit({
      name: name.trim(),
      displayName: displayName.trim(),
      description: description.trim(),
      businessCategory,
      status,
      monthlyPrice: monthlyNum,
      annualPrice: annualNum,
      currency: currency.trim().toUpperCase() || 'INR',
      allowMonthly,
      allowAnnual,
      trialDays: trialNum,
      maxUsers: parsedUsers,
      maxClients: parsedClients,
      maxInvoices: parsedInvoices,
      maxStorageMb: parsedStorage,
      features,
    });
  };

  const enabledCount = Object.values(features).filter(Boolean).length;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {mode === 'edit' && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] px-4 py-3 text-xs text-[#1D4ED8]">
          <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#2563EB]" aria-hidden="true" />
          <span>
            Updating plan pricing affects only <strong>new subscriptions</strong>. Existing
            subscribed businesses retain their agreed pricing and billing terms.
          </span>
        </div>
      )}

      {serverError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      )}

      {/* Section 1: Basic Information */}
      <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 sm:p-6 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] space-y-5">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563EB] text-[#FFFFFF]">
            <Info className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#000000]">Basic Information</h2>
            <p className="text-xs text-[#000000]">
              Plan identity, category tagging, and availability status
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="plan-name" className="block text-sm font-semibold text-[#000000]">
              Plan Name (Unique Key) <span className="text-red-600">*</span>
            </label>
            <input
              id="plan-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., starter, professional, enterprise"
              className="block h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3.5 text-sm text-[#000000] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
            />
            {errors.name && <p className="text-xs font-medium text-red-600">{errors.name}</p>}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="plan-display-name"
              className="block text-sm font-semibold text-[#000000]"
            >
              Plan Display Name <span className="text-red-600">*</span>
            </label>
            <input
              id="plan-display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g., Professional"
              className="block h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3.5 text-sm text-[#000000] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
            />
            {errors.displayName && (
              <p className="text-xs font-medium text-red-600">{errors.displayName}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="plan-category" className="block text-sm font-semibold text-[#000000]">
              Business Category
            </label>
            <select
              id="plan-category"
              value={businessCategory}
              onChange={(e) => setBusinessCategory(e.target.value as BusinessCategory)}
              className="block h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3.5 text-sm text-[#000000] focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
            >
              {BUSINESS_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[#000000]">
              Optional recommended category. Plans stay separate from business category rules.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="plan-status" className="block text-sm font-semibold text-[#000000]">
              Plan Status
            </label>
            <select
              id="plan-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as PlanStatus)}
              className="block h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3.5 text-sm text-[#000000] focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
            >
              <option value="ACTIVE">Active (Available for new subscriptions)</option>
              <option value="INACTIVE">Inactive (Hidden from new sign-ups)</option>
            </select>
          </div>

          <div className="md:col-span-2 space-y-1.5">
            <label
              htmlFor="plan-description"
              className="block text-sm font-semibold text-[#000000]"
            >
              Plan Description
            </label>
            <textarea
              id="plan-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summarize who this plan is best suited for..."
              className="block w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#000000] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15 resize-y"
            />
          </div>
        </div>
      </section>

      {/* Section 2: Pricing Configuration */}
      <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 sm:p-6 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] space-y-5">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563EB] text-[#FFFFFF]">
            <IndianRupee className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#000000]">Pricing Configuration</h2>
            <p className="text-xs text-[#000000]">
              Configure monthly/annual pricing, billing cycles, and optional trial period
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="plan-monthly" className="block text-sm font-semibold text-[#000000]">
              Monthly Price (₹)
            </label>
            <input
              id="plan-monthly"
              type="number"
              min={0}
              step="0.01"
              value={monthlyPrice}
              onChange={(e) => setMonthlyPrice(e.target.value)}
              placeholder="2499"
              className="block h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3.5 text-sm text-[#000000] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
            />
            {errors.monthlyPrice && (
              <p className="text-xs font-medium text-red-600">{errors.monthlyPrice}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="plan-annual" className="block text-sm font-semibold text-[#000000]">
              Annual Price (₹)
            </label>
            <input
              id="plan-annual"
              type="number"
              min={0}
              step="0.01"
              value={annualPrice}
              onChange={(e) => setAnnualPrice(e.target.value)}
              placeholder="24990"
              className="block h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3.5 text-sm text-[#000000] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
            />
            {errors.annualPrice && (
              <p className="text-xs font-medium text-red-600">{errors.annualPrice}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="plan-currency" className="block text-sm font-semibold text-[#000000]">
              Currency
            </label>
            <input
              id="plan-currency"
              type="text"
              maxLength={10}
              value={currency}
              onChange={(e) => setCurrency(e.target.value.toUpperCase())}
              className="block h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3.5 text-sm uppercase text-[#000000] focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="plan-trial" className="block text-sm font-semibold text-[#000000]">
              Trial Period (Days)
            </label>
            <input
              id="plan-trial"
              type="number"
              min={0}
              max={365}
              step={1}
              value={trialDays}
              onChange={(e) => setTrialDays(e.target.value)}
              className="block h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3.5 text-sm text-[#000000] focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
            />
            {errors.trialDays && (
              <p className="text-xs font-medium text-red-600">{errors.trialDays}</p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-2">
          <p className="text-sm font-semibold text-[#000000]">Billing Cycle Availability</p>
          <div className="flex flex-wrap items-center gap-6">
            <label className="inline-flex items-center gap-2 text-sm text-[#000000] cursor-pointer">
              <input
                type="checkbox"
                checked={allowMonthly}
                onChange={(e) => setAllowMonthly(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#2563EB] accent-[#2563EB]"
              />
              <span>Monthly Billing</span>
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-[#000000] cursor-pointer">
              <input
                type="checkbox"
                checked={allowAnnual}
                onChange={(e) => setAllowAnnual(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#2563EB] accent-[#2563EB]"
              />
              <span>Annual Billing</span>
            </label>
          </div>
          {errors.billingCycles && (
            <p className="text-xs font-medium text-red-600">{errors.billingCycles}</p>
          )}
        </div>
      </section>

      {/* Section 3: Usage Limits */}
      <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 sm:p-6 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] space-y-5">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563EB] text-[#FFFFFF]">
            <Gauge className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#000000]">Usage Limits</h2>
            <p className="text-xs text-[#000000]">
              Set numeric limits or check Unlimited (stored explicitly as NULL)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <LimitInput
            id="limit-users"
            label="Maximum Users"
            value={maxUsers}
            unlimited={maxUsersUnlimited}
            placeholder="e.g., 10"
            onValueChange={setMaxUsers}
            onUnlimitedChange={setMaxUsersUnlimited}
            error={errors.maxUsers}
          />
          <LimitInput
            id="limit-clients"
            label="Maximum Clients"
            value={maxClients}
            unlimited={maxClientsUnlimited}
            placeholder="e.g., 500"
            onValueChange={setMaxClients}
            onUnlimitedChange={setMaxClientsUnlimited}
            error={errors.maxClients}
          />
          <LimitInput
            id="limit-invoices"
            label="Maximum Invoices"
            value={maxInvoices}
            unlimited={maxInvoicesUnlimited}
            suffix="/mo"
            placeholder="e.g., 1000"
            onValueChange={setMaxInvoices}
            onUnlimitedChange={setMaxInvoicesUnlimited}
            error={errors.maxInvoices}
          />
          <LimitInput
            id="limit-storage"
            label="Maximum Storage"
            value={maxStorageMb}
            unlimited={maxStorageUnlimited}
            suffix="MB"
            placeholder="e.g., 5120"
            onValueChange={setMaxStorageMb}
            onUnlimitedChange={setMaxStorageUnlimited}
            error={errors.maxStorageMb}
          />
        </div>
      </section>

      {/* Section 4: Feature Configuration */}
      <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 sm:p-6 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563EB] text-[#FFFFFF]">
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-bold text-[#000000]">Feature Configuration</h2>
              <p className="text-xs text-[#000000]">
                Toggle which capabilities are included with this plan
              </p>
            </div>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] px-3 py-1 text-xs font-semibold text-[#2563EB]">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            {enabledCount} / {PLAN_FEATURE_DEFINITIONS.length} enabled
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {PLAN_FEATURE_DEFINITIONS.map((feat) => {
            const enabled = Boolean(features[feat.key]);
            return (
              <button
                key={feat.key}
                type="button"
                role="switch"
                aria-checked={enabled}
                onClick={() => toggleFeature(feat.key)}
                className={cn(
                  'flex items-center justify-between gap-4 rounded-xl border p-3.5 text-left transition-all',
                  enabled
                    ? 'border-[#93C5FD] bg-[#EFF6FF]/60'
                    : 'border-slate-200 bg-[#FFFFFF] hover:bg-slate-50',
                )}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#000000]">{feat.label}</p>
                  <p className="text-xs text-[#000000] mt-0.5">{feat.description}</p>
                </div>
                <span
                  aria-hidden="true"
                  className={cn(
                    'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors',
                    enabled ? 'bg-[#2563EB]' : 'bg-slate-300',
                  )}
                >
                  <span
                    className={cn(
                      'inline-block h-4 w-4 transform rounded-full bg-[#FFFFFF] shadow transition-transform',
                      enabled ? 'translate-x-6' : 'translate-x-1',
                    )}
                  />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Actions */}
      <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-3">
        <Link
          href={
            mode === 'edit' && initialPlan
              ? `/dashboard/admin/plans/${initialPlan.id}`
              : '/dashboard/admin/plans'
          }
          className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-[#FFFFFF] px-5 text-sm font-semibold text-[#000000] hover:bg-slate-50"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-6 text-sm font-semibold text-[#FFFFFF] shadow-sm hover:bg-[#1D4ED8] disabled:opacity-60"
        >
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="h-4 w-4" aria-hidden="true" />
          )}
          <span>
            {isSubmitting
              ? mode === 'create'
                ? 'Creating Plan...'
                : 'Saving Changes...'
              : mode === 'create'
                ? 'Create Plan'
                : 'Save Changes'}
          </span>
        </button>
      </div>
    </form>
  );
}
