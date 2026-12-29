import { CTASection } from '@/components/public/CTASection';
import { FAQSection } from '@/components/public/FAQSection';
import { FeaturesSection } from '@/components/public/FeaturesSection';
import { HeroSection } from '@/components/public/HeroSection';
import { HowItWorks } from '@/components/public/HowItWorks';
import { PricingSection } from '@/components/public/PricingSection';
import { ServicesSection } from '@/components/public/ServicesSection';
import { Testimonials } from '@/components/public/Testimonials';
import { TrustSection } from '@/components/public/TrustSection';
import { fetchPublicPlansServer } from '@/lib/public-plans-server';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const initialPlans = await fetchPublicPlansServer();

  return (
    <>
      <HeroSection />
      <TrustSection />
      <ServicesSection />
      <FeaturesSection />
      <HowItWorks />
      <PricingSection initialPlans={initialPlans} />
      <Testimonials />
      <FAQSection />
      <CTASection />
    </>
  );
}
