import type { ReactNode } from 'react';
import { ScrollReveal } from '@/components/animations/ScrollReveal';

interface PageHeroProps {
  eyebrow: string;
  title: string;
  highlight?: string;
  description: string;
  children?: ReactNode;
}

export function PageHero({
  eyebrow,
  title,
  highlight,
  description,
  children,
}: PageHeroProps) {
  return (
    <section className="relative overflow-hidden border-b border-slate-200/70 bg-white py-16 sm:py-20 lg:py-24">
      <div
        className="pointer-events-none absolute inset-0 -z-10"
        aria-hidden="true"
      >
        <div
          className="absolute inset-0 opacity-55"
          style={{
            backgroundImage: 'radial-gradient(#dbeafe 1px, transparent 1px)',
            backgroundSize: '26px 26px',
            maskImage:
              'radial-gradient(ellipse 70% 70% at 50% 35%, #000 40%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 70% 70% at 50% 35%, #000 40%, transparent 100%)',
          }}
        />
        <div className="absolute -top-28 left-1/2 h-[340px] w-[680px] -translate-x-1/2 rounded-full bg-gradient-to-br from-blue-100/80 via-sky-50 to-indigo-100/70 blur-3xl" />
      </div>

      <div className="mx-auto w-full max-w-4xl px-4 text-center sm:px-6 lg:px-8">
        <ScrollReveal>
          <span className="inline-flex items-center rounded-full border border-brand-200/80 bg-brand-50/90 px-3.5 py-1 text-xs font-semibold text-brand-700 shadow-sm">
            {eyebrow}
          </span>
          <h1 className="mt-5 text-3xl font-bold tracking-tight text-navy-900 sm:text-5xl sm:leading-[1.1]">
            {title}
            {highlight ? (
              <>
                {' '}
                <span className="bg-gradient-to-r from-brand-600 via-blue-500 to-indigo-600 bg-clip-text text-transparent">
                  {highlight}
                </span>
              </>
            ) : null}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
            {description}
          </p>
          {children ? (
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              {children}
            </div>
          ) : null}
        </ScrollReveal>
      </div>
    </section>
  );
}
