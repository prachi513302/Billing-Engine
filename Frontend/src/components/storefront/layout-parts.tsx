import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

/** Centres cards, so one or two offerings do not sit stranded on the left. */
export const OFFERING_GRID =
  'flex flex-wrap justify-center gap-6 [&>*]:w-full [&>*]:max-w-sm sm:[&>*]:w-[calc(50%-0.75rem)] lg:[&>*]:w-[calc(33.333%-1rem)]';

/** Dotted texture and soft glows behind hero areas. */
export function HeroBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 [background-image:radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <div className="absolute -left-24 -top-32 h-96 w-96 rounded-full bg-brand-100/60 blur-3xl" />
      <div className="absolute -right-24 top-10 h-80 w-80 rounded-full bg-brand-50 blur-3xl" />
    </div>
  );
}

export function PageHeader({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <section className="relative border-b border-slate-100 bg-gradient-to-b from-brand-50/60 to-white">
      <HeroBackdrop />
      <div className="relative mx-auto max-w-3xl px-4 py-14 text-center sm:px-6 sm:py-20">
        <h1 className="text-3xl font-bold tracking-tight text-navy-900 sm:text-5xl">{title}</h1>
        <span aria-hidden="true" className="mx-auto mt-5 block h-1 w-14 rounded-full bg-brand-600" />
        {children && (
          <div className="mt-5 text-base leading-relaxed text-slate-600 sm:text-lg">{children}</div>
        )}
      </div>
    </section>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="mx-auto mb-10 max-w-2xl text-center">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600">{eyebrow}</p>
      <h2 className="mt-3 text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">{title}</h2>
      {description && <p className="mt-3 text-sm text-slate-600 sm:text-base">{description}</p>}
    </div>
  );
}

export function SectionLink({ href, label }: { href: string; label: string }) {
  return (
    <div className="mt-10 text-center">
      <Link
        href={href}
        className="group inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 text-sm font-semibold text-brand-700 shadow-sm transition-colors hover:border-brand-200 hover:bg-brand-50"
      >
        {label}
        <ArrowRight
          className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </Link>
    </div>
  );
}
