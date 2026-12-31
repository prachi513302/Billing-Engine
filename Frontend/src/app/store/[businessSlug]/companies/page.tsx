import type { Metadata } from 'next';
import { CompanyDirectory } from '@/components/public/CompanyDirectory';
import { PageHero } from '@/components/public/PageHero';

export const metadata: Metadata = {
  title: 'Companies',
};

export default function StorefrontCompaniesPage() {
  return (
    <>
      <PageHero
        eyebrow="Companies"
        title="Choose the company you want"
        highlight="services from"
        description="Pick a company, compare its plans and pay securely online."
      />
      <CompanyDirectory />
    </>
  );
}
