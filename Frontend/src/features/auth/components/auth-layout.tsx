import React from 'react';
import { BillSphereLogo } from './billsphere-logo';
import { cn } from '@/components/ui/cn';

export interface AuthLayoutProps {
  children: React.ReactNode;
  maxWidthClass?: string;
  variant?: 'split' | 'centered';
  badge?: string;
  headline?: string;
  description?: string;
}

const billingPillars = [
  {
    index: '01',
    title: 'Effortless Automation',
    copy: 'Generate invoices, schedule renewals, and reconcile payments automatically.',
  },
  {
    index: '02',
    title: 'Accuracy at Scale',
    copy: 'Real-time tax, usage, and subscription calculations you can always trust.',
  },
  {
    index: '03',
    title: 'Built for Growth',
    copy: 'One flexible billing engine from your first customer to global enterprise.',
  },
];

export function AuthLayout({
  children,
  maxWidthClass = 'max-w-[460px]',
}: AuthLayoutProps) {
  const isWideForm = maxWidthClass === 'max-w-3xl';

  return (
    <div className="min-h-screen w-full overflow-x-hidden flex flex-col bg-[#FFFFFF]">
      <header className="w-full border-b border-[#DBEAFE] bg-[#FFFFFF]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-8 lg:px-12 xl:px-16">
          <div className="flex items-center gap-3">
            <BillSphereLogo size="md" />
            <span className="hidden sm:inline-block h-4 w-px bg-[#DBEAFE]" aria-hidden="true" />
            <span className="hidden sm:inline-block text-xs font-medium text-[#000000]">
              Billing Engine as a Service
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center bg-[#FFFFFF] px-4 py-10 sm:px-8 lg:px-12 xl:px-16">
        <div
          className={cn(
            'mx-auto flex w-full max-w-7xl flex-col items-center gap-12',
            isWideForm
              ? 'xl:flex-row xl:items-start xl:justify-between xl:gap-16'
              : 'lg:flex-row lg:items-center lg:justify-between lg:gap-16 xl:gap-24',
          )}
        >
          {/* Left: Form */}
          <div className={cn('w-full shrink-0', maxWidthClass)}>{children}</div>

          {/* Right: Billing Engine Typography */}
          <aside
            className={cn(
              'hidden w-full max-w-lg flex-col justify-center space-y-8 lg:ml-auto',
              isWideForm ? 'xl:flex xl:pt-12' : 'lg:flex',
            )}
          >
            <div className="space-y-4">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.22em] text-[#2563EB]">
                Precision Billing Engine
              </p>
              <h2 className="font-serif text-4xl xl:text-[42px] font-bold leading-[1.15] tracking-tight text-[#2563EB]">
                Powering every{' '}
                <span className="italic font-medium text-[#1D4ED8]">
                  invoice, payment &amp; renewal
                </span>{' '}
                with clarity.
              </h2>
              <p className="font-sans text-[15px] leading-relaxed text-[#000000]">
                Built for modern businesses that demand speed, accuracy, and seamless
                automation across every billing cycle.
              </p>
            </div>

            <div className="space-y-5 border-t border-[#DBEAFE] pt-6">
              {billingPillars.map((pillar) => (
                <div key={pillar.index} className="flex items-start gap-4">
                  <span className="font-mono text-xs font-semibold tracking-wider text-[#2563EB] pt-1">
                    {pillar.index}
                  </span>
                  <div className="space-y-1">
                    <h3 className="font-serif text-lg font-semibold leading-snug text-[#2563EB]">
                      {pillar.title}
                    </h3>
                    <p className="font-sans text-sm leading-relaxed text-[#000000]">
                      {pillar.copy}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
