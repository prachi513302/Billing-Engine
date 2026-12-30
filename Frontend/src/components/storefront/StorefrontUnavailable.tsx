import Link from 'next/link';
import { ArrowLeft, Store } from 'lucide-react';

export function StorefrontUnavailable({
  status,
  message,
}: {
  status: number;
  message: string;
}) {
  const isNotFound = status === 404;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-16 text-center">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-card sm:p-10">
        <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
          <Store className="h-7 w-7" aria-hidden="true" />
        </span>

        <h1 className="mt-6 text-2xl font-bold tracking-tight text-navy-900">
          {isNotFound ? 'Business Website Not Found' : 'Website Temporarily Unavailable'}
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          {message ||
            (isNotFound
              ? 'We could not find a public business website matching this URL.'
              : 'This business website is currently inactive or disabled.')}
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/"
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 sm:w-auto"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
