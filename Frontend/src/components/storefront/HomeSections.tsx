import Link from 'next/link';
import {
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  Cloud,
  Database,
  LifeBuoy,
  Monitor,
  Palette,
  Plug,
  Quote,
  Smartphone,
} from 'lucide-react';
import { ScrollReveal } from '@/components/animations/ScrollReveal';
import { cn } from '@/components/ui/cn';
import type { ServiceIcon, StorefrontContent } from '@/lib/storefront-content';
import { SectionHeading } from './layout-parts';

const ICONS: Record<ServiceIcon, typeof Monitor> = {
  web: Monitor,
  api: Plug,
  database: Database,
  mobile: Smartphone,
  cloud: Cloud,
  ai: Bot,
  design: Palette,
  support: LifeBuoy,
};

const CARD = 'h-full rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card';
const WRAP = 'mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8';
const TINT = 'border-y border-slate-100 bg-slate-50/60';

export function StatsBand({ stats }: { stats: Array<{ value: string; label: string }> }) {
  if (stats.length === 0) return null;
  return (
    <section aria-label="Company statistics" className="relative mx-auto -mt-14 max-w-5xl px-4 sm:px-6">
      <dl className="flex flex-wrap justify-center gap-y-6 rounded-3xl border border-slate-200/80 bg-white px-4 py-7 shadow-card-hover">
        {stats.map((stat) => (
          <div key={stat.label} className="flex w-1/2 flex-col-reverse px-2 text-center lg:w-auto lg:flex-1">
            <dt className="mt-1 text-xs font-medium text-slate-500 sm:text-sm">{stat.label}</dt>
            <dd className="text-3xl font-bold tracking-tight text-brand-600">{stat.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function AboutSection({
  name,
  href,
  about,
}: {
  name: string;
  href: string;
  about: StorefrontContent['about'];
}) {
  return (
    <section className={WRAP}>
      <div className="grid items-center gap-10 lg:grid-cols-2">
        <ScrollReveal>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600">About {name}</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">{about.heading}</h2>
          {about.paragraphs.map((text) => (
            <p key={text} className="mt-4 whitespace-pre-line leading-relaxed text-slate-600">
              {text}
            </p>
          ))}
          <Link href={href} className="mt-6 inline-flex text-sm font-semibold text-brand-600 hover:text-brand-700">
            Read more about us →
          </Link>
        </ScrollReveal>
        {about.highlights.length > 0 && (
          <ScrollReveal delay={0.08}>
            <ul className="space-y-3 rounded-3xl border border-brand-100 bg-brand-50/50 p-6 sm:p-8">
              {about.highlights.map((item) => (
                <li key={item} className="flex items-center gap-3 rounded-xl bg-white p-4 text-sm font-semibold text-navy-900 shadow-sm">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-brand-600" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </ScrollReveal>
        )}
      </div>
    </section>
  );
}

export function ServicesSection({ services }: { services: StorefrontContent['services'] }) {
  return (
    <section className={TINT}>
      <div className={WRAP}>
        <SectionHeading eyebrow="What we do" title="IT Services" />
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {services.map((service) => {
            const Icon = ICONS[service.icon];
            return (
              <li key={service.title} className={cn(CARD, 'transition-shadow hover:shadow-card-hover')}>
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-base font-bold text-navy-900">{service.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{service.text}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export function WhyChooseSection({
  name,
  items,
}: {
  name: string;
  items: Array<{ title: string; description: string }>;
}) {
  return (
    <section className={WRAP}>
      <SectionHeading eyebrow="The difference" title={`Why Choose ${name}`} />
      <ul className="flex flex-wrap justify-center gap-5">
        {items.map((item) => (
          <li key={item.title} className={cn(CARD, 'w-full sm:w-[calc(50%-0.625rem)] lg:w-[calc(25%-0.95rem)]')}>
            <CheckCircle2 className="h-6 w-6 text-brand-600" aria-hidden="true" />
            <h3 className="mt-4 text-base font-bold text-navy-900">{item.title}</h3>
            {item.description && <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.description}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ProcessSection({ steps }: { steps: StorefrontContent['process'] }) {
  return (
    <section className={TINT}>
      <div className={WRAP}>
        <SectionHeading eyebrow="How it works" title="Working Process" />
        <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <li key={step.title} className={CARD}>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
                {index + 1}
              </span>
              <h3 className="mt-4 text-base font-bold text-navy-900">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function TechnologiesSection({ groups }: { groups: StorefrontContent['technologies'] }) {
  return (
    <section className={WRAP}>
      <SectionHeading eyebrow="Our stack" title="Technologies" />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {groups.map((group) => (
          <div key={group.group} className={CARD}>
            <h3 className="text-sm font-bold uppercase tracking-wide text-navy-900">{group.group}</h3>
            <ul className="mt-4 flex flex-wrap gap-2">
              {group.items.map((item) => (
                <li key={item} className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 ring-1 ring-brand-100">
                  <Check className="h-3 w-3" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

export function TestimonialsSection({ items }: { items: StorefrontContent['testimonials'] }) {
  if (items.length === 0) return null;
  return (
    <section className={TINT}>
      <div className={WRAP}>
        <SectionHeading eyebrow="Client feedback" title="Testimonials" />
        <ul className="flex flex-wrap justify-center gap-5">
          {items.map((item) => (
            <li key={item.name} className={cn(CARD, 'w-full max-w-sm lg:w-[calc(33.333%-0.85rem)]')}>
              <Quote className="h-6 w-6 text-brand-600" aria-hidden="true" />
              <blockquote className="mt-4 text-sm leading-relaxed text-slate-700">{item.quote}</blockquote>
              <p className="mt-4 text-sm font-bold text-navy-900">{item.name}</p>
              <p className="text-xs text-slate-500">{item.role}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function FaqSection({ items }: { items: StorefrontContent['faq'] }) {
  return (
    <section className={WRAP}>
      <SectionHeading eyebrow="Questions" title="Frequently Asked Questions" />
      <div className="mx-auto max-w-3xl space-y-3">
        {items.map((item) => (
          <details key={item.question} className="group rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 text-sm font-bold text-navy-900 [&::-webkit-details-marker]:hidden">
              {item.question}
              <ChevronDown className="h-4 w-4 shrink-0 text-brand-600 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <p className="px-5 pb-5 text-sm leading-relaxed text-slate-600">{item.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
