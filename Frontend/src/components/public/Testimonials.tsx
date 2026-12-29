import { Star } from 'lucide-react';
import { ScrollReveal } from '@/components/animations/ScrollReveal';
import {
  StaggerContainer,
  StaggerItem,
} from '@/components/animations/StaggerContainer';

const TESTIMONIALS = [
  {
    quote:
      'BillSphere cut our monthly invoicing cycle from three full days to under twenty minutes. GST calculations and credit notes now reconcile automatically without spreadsheet errors.',
    author: 'Ananya Sharma',
    role: 'Finance Lead, Northstar Cloud',
    initials: 'AS',
    avatarClass: 'bg-brand-50 text-brand-700 ring-brand-200',
  },
  {
    quote:
      'Having separate, clean portals for admins, businesses, and customers removed almost all our billing support tickets. Clients download their PDF invoices anytime.',
    author: 'Rohan Kulkarni',
    role: 'Co-founder, Meridian Labs',
    initials: 'RK',
    avatarClass: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  },
  {
    quote:
      'The overdue and partially paid invoice buckets give us immediate clarity on cash flow. Renewals trigger on time and our finance team always knows what is coming next.',
    author: 'Priya Nair',
    role: 'Head of Operations, Vertex Logistics',
    initials: 'PN',
    avatarClass: 'bg-sky-50 text-sky-700 ring-sky-200',
  },
] as const;

export function Testimonials() {
  return (
    <section
      id="testimonials"
      aria-labelledby="testimonials-heading"
      className="bg-white py-20 sm:py-24 lg:py-28"
    >
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-600">
            Testimonials
          </p>
          <h2
            id="testimonials-heading"
            className="mt-3 text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl"
          >
            Loved by teams who run serious billing
          </h2>
          <p className="mt-4 text-base text-slate-600">
            See how founders and finance leaders simplify recurring revenue with
            BillSphere.
          </p>
        </ScrollReveal>

        <StaggerContainer
          staggerDelay={0.09}
          className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-3"
        >
          {TESTIMONIALS.map((item) => (
            <StaggerItem key={item.author}>
              <figure className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-7 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                <div>
                  <div
                    className="flex items-center gap-1 text-amber-400"
                    aria-label="5 out of 5 stars"
                  >
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className="h-4 w-4 fill-current"
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  <blockquote className="mt-4 text-sm leading-relaxed text-slate-700">
                    &ldquo;{item.quote}&rdquo;
                  </blockquote>
                </div>

                <figcaption className="mt-6 flex items-center gap-3 border-t border-slate-100 pt-5">
                  <span
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ring-1 ${item.avatarClass}`}
                    aria-hidden="true"
                  >
                    {item.initials}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-navy-900">
                      {item.author}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {item.role}
                    </p>
                  </div>
                </figcaption>
              </figure>
            </StaggerItem>
          ))}
        </StaggerContainer>
      </div>
    </section>
  );
}
