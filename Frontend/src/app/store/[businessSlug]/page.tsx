import Link from 'next/link';
import { ArrowRight, MapPin } from 'lucide-react';
import { ScrollReveal } from '@/components/animations/ScrollReveal';
import {
  HomePlansGrid,
  HomeServicesGrid,
} from '@/components/storefront/HomeOfferingGrids';
import { HeroBackdrop, SectionHeading, SectionLink } from '@/components/storefront/layout-parts';
import {
  AboutSection,
  FaqSection,
  ProcessSection,
  ServicesSection,
  StatsBand,
  TechnologiesSection,
  TestimonialsSection,
  WhyChooseSection,
} from '@/components/storefront/HomeSections';
import { StorefrontUnavailable } from '@/components/storefront/StorefrontUnavailable';
import { formatBusinessLocation } from '@/components/storefront/format';
import { storefrontImageUrl } from '@/lib/storefront-api';
import { getStorefrontContent } from '@/lib/storefront-content';
import { fetchStorefrontHomeServer } from '@/lib/storefront-server';

export const dynamic = 'force-dynamic';

export default async function StorefrontHomePage({
  params,
}: {
  params: Promise<{ businessSlug: string }>;
}) {
  const { businessSlug } = await params;
  const result = await fetchStorefrontHomeServer(businessSlug);

  if (!result.ok) {
    return <StorefrontUnavailable status={result.status} message={result.message} />;
  }

  const { business, featuredServices, featuredPlans, availability } = result.data;
  const base = `/store/${business.slug}`;
  const bannerSrc = storefrontImageUrl(business.bannerUrl);
  const location = formatBusinessLocation(business);
  const heroHeading = business.tagline || business.name;
  const heroDescription =
    business.description ||
    `Discover products, services, and pricing plans offered by ${business.name}.`;

  const content = getStorefrontContent(business.slug);
  // Text the owner saved in the profile wins over the content file.
  const aboutText = [business.description, business.mission].filter((t): t is string => Boolean(t));
  const about = content && {
    ...content.about,
    paragraphs: aboutText.length > 0 ? aboutText : content.about.paragraphs,
  };
  const whyChooseUs =
    business.whyChooseUs.length > 0 ? business.whyChooseUs : (content?.whyChooseUs ?? []);
  const trials = featuredServices.filter((o) => o.type === 'FREE_TRIAL');
  const oneTime = featuredServices.filter((o) => o.type === 'ONE_TIME');
  const stats = content
    ? [
        ...content.stats,
        { value: String(content.services.length), label: 'IT services' },
        {
          value: String(content.technologies.reduce((sum, g) => sum + g.items.length, 0)),
          label: 'Technologies & integrations',
        },
        ...(availability.hasFreeTrials ? [{ value: '14', label: 'Day free trial' }] : []),
        { value: String(content.process.length), label: 'Step working process' },
      ]
    : [];

  return (
    <div className="bg-white">
      {/* 1. Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-brand-50/70 via-white to-white">
        <HeroBackdrop />
        <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 pb-24 pt-16 sm:px-6 sm:pb-28 sm:pt-24 lg:grid-cols-12 lg:px-8">
          <div className={bannerSrc ? 'lg:col-span-6' : 'mx-auto max-w-3xl text-center lg:col-span-12'}>
            <ScrollReveal>
              {(business.tagline || location) && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200/80 bg-white px-3.5 py-1.5 text-xs font-semibold text-brand-700 shadow-sm">
                  {!business.tagline && <MapPin className="h-3.5 w-3.5" aria-hidden="true" />}
                  {business.tagline ? business.name : location}
                </span>
              )}

              <h1 className="mt-6 text-4xl font-bold tracking-tight text-navy-900 sm:text-6xl sm:leading-[1.08]">
                {heroHeading}
              </h1>

              <p
                className={`mt-5 text-base leading-relaxed text-slate-600 sm:text-lg ${
                  bannerSrc ? 'max-w-xl' : 'mx-auto max-w-2xl'
                }`}
              >
                {heroDescription}
              </p>

              <div
                className={`mt-8 flex flex-col gap-3 sm:flex-row ${
                  bannerSrc ? '' : 'justify-center'
                }`}
              >
                <Link
                  href={`${base}/pricing`}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-brand-600 px-7 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgba(37,99,235,0.65)] transition-all hover:-translate-y-0.5 hover:bg-brand-700"
                >
                  <span>Get Started</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href={`${base}/services`}
                  className="inline-flex h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-7 text-sm font-semibold text-navy-800 shadow-sm transition-colors hover:border-slate-300 hover:bg-slate-50"
                >
                  Explore Services
                </Link>
              </div>
            </ScrollReveal>
          </div>

          {bannerSrc && (
            <div className="lg:col-span-6">
              <ScrollReveal delay={0.1} direction="left">
                <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-card">
                  <img
                    src={bannerSrc}
                    alt={`${business.name} banner`}
                    className="h-72 w-full object-cover sm:h-96"
                  />
                </div>
              </ScrollReveal>
            </div>
          )}
        </div>
      </section>

      {/* 3. Company Statistics */}
      <StatsBand stats={stats} />

      {/* 4. About */}
      {about && <AboutSection name={business.name} href={`${base}/about`} about={about} />}

      {/* 5. IT Services */}
      {content && <ServicesSection services={content.services} />}

      {/* 6. Why Choose Us */}
      {whyChooseUs.length > 0 && <WhyChooseSection name={business.name} items={whyChooseUs} />}

      {/* 7. Working Process */}
      {content && <ProcessSection steps={content.process} />}

      {/* 8. Subscription Plans, with the free trial alongside */}
      {(featuredPlans.length > 0 || trials.length > 0) && (
        <section id="plans" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <ScrollReveal>
            <SectionHeading
              eyebrow="Pricing"
              title="Subscription Plans"
              description={`Clear recurring plans from ${business.name}.`}
            />
          </ScrollReveal>
          {featuredPlans.length > 0 && (
            <HomePlansGrid slug={business.slug} plans={featuredPlans} />
          )}
          {trials.length > 0 && (
            <div className="mt-14">
              <h3 className="mb-6 text-center text-xl font-bold text-navy-900">
                Or start with a 14-day free trial
              </h3>
              <HomeServicesGrid slug={business.slug} offerings={trials} />
            </div>
          )}
          <SectionLink href={`${base}/pricing`} label="Compare all plans" />
        </section>
      )}

      {/* 9. One-Time Services */}
      {(oneTime.length > 0 || content) && (
        <section className="border-y border-slate-100 bg-slate-50/60">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
            <SectionHeading eyebrow="Pay once" title="One-Time Services" />
            {oneTime.length > 0 ? (
              <>
                <HomeServicesGrid slug={business.slug} offerings={oneTime} />
                <SectionLink href={`${base}/services`} label="View all services" />
              </>
            ) : (
              <div className="mx-auto max-w-2xl rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                <p className="text-sm text-slate-600">
                  Need a single project rather than a monthly plan? Tell us what you have in mind.
                </p>
                <SectionLink href={`${base}/contact`} label="Request a quote" />
              </div>
            )}
          </div>
        </section>
      )}

      {/* 10. Technologies */}
      {content && <TechnologiesSection groups={content.technologies} />}

      {/* 11. Testimonials */}
      {content && <TestimonialsSection items={content.testimonials} />}

      {/* 12. FAQ */}
      {content && <FaqSection items={content.faq} />}

      {/* 13. Call to Action */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8">
        <ScrollReveal>
          <div className="relative overflow-hidden rounded-3xl bg-navy-900 px-6 py-12 text-center shadow-xl sm:px-12 sm:py-16">
            <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-brand-600/30 blur-3xl" />
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-20 h-72 w-72 rounded-full bg-brand-600/20 blur-3xl" />
            <h2 className="relative text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Ready to get started with {business.name}?
            </h2>
            <p className="relative mx-auto mt-3 max-w-xl text-sm text-slate-300 sm:text-base">
              Browse available services and pricing plans or reach out to our team directly.
            </p>
            <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                href={`${base}/pricing`}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-brand-600 px-7 text-sm font-semibold text-white transition-colors hover:bg-brand-500"
              >
                <span>View Pricing</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href={`${base}/contact`}
                className="inline-flex h-12 items-center justify-center rounded-xl border border-white/20 bg-white/10 px-7 text-sm font-semibold text-white transition-colors hover:bg-white/20"
              >
                Contact Us
              </Link>
            </div>
          </div>
        </ScrollReveal>
      </section>
    </div>
  );
}
