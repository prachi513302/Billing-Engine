import { getBusinessInitials } from '@/components/storefront/format';
import { storefrontImageUrl } from '@/lib/storefront-api';
import type { DirectoryCompany } from '@/types/storefront.types';

export function CompanyLogo({ company }: { company: DirectoryCompany }) {
  const logo = storefrontImageUrl(company.logoUrl);

  return logo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={logo} alt="" className="h-14 w-14 shrink-0 rounded-2xl border border-slate-200 bg-white object-cover" />
  ) : (
    <span
      aria-hidden="true"
      className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-indigo-600 text-base font-bold text-white"
    >
      {getBusinessInitials(company.name)}
    </span>
  );
}
