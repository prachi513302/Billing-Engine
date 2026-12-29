import React from 'react';
import Link from 'next/link';
import { cn } from '@/components/ui/cn';

export function BillSphereLogo({
  className,
  href = '/',
  size = 'md',
  theme = 'light',
}: {
  className?: string;
  href?: string | null;
  size?: 'sm' | 'md' | 'lg';
  theme?: 'light' | 'dark';
}) {
  const iconSizes = {
    sm: 'h-8 w-8',
    md: 'h-9 w-9',
    lg: 'h-11 w-11',
  };
  const svgSizes = {
    sm: 'h-4 w-4',
    md: 'h-5 w-5',
    lg: 'h-6 w-6',
  };
  const textSizes = {
    sm: 'text-lg',
    md: 'text-xl',
    lg: 'text-2xl',
  };

  const isDark = theme === 'dark';

  const content = (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <span
        className={cn(
          'inline-flex items-center justify-center rounded-xl transition-transform',
          isDark
            ? 'bg-[#FFFFFF] text-[#2563EB] ring-1 ring-[#DBEAFE] shadow-[0_6px_18px_-6px_rgba(37,99,235,0.35)]'
            : 'bg-[#2563EB] text-[#FFFFFF] shadow-[0_6px_18px_-6px_rgba(37,99,235,0.5)]',
          iconSizes[size],
        )}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 24 24"
          className={svgSizes[size]}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="8.5" strokeOpacity="0.95" />
          <path d="M3.8 12h16.4" strokeOpacity="0.75" />
          <ellipse cx="12" cy="12" rx="4" ry="8.5" strokeOpacity="0.9" />
        </svg>
      </span>
      <span
        className={cn(
          'font-bold tracking-tight',
          isDark ? 'text-[#FFFFFF]' : 'text-[#1D4ED8]',
          textSizes[size],
        )}
      >
        Bill<span className={isDark ? 'text-[#DBEAFE]' : 'text-[#2563EB]'}>Sphere</span>
      </span>
    </span>
  );

  if (href === null) {
    return content;
  }

  return (
    <Link
      href={href}
      className="inline-flex items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30"
    >
      {content}
    </Link>
  );
}
