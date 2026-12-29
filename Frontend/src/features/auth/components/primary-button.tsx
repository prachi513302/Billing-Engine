'use client';

import React from 'react';
import { cn } from '@/components/ui/cn';

export interface PrimaryButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'solid' | 'outline' | 'soft';
  size?: 'md' | 'lg';
  fullWidth?: boolean;
}

const variantClasses: Record<NonNullable<PrimaryButtonProps['variant']>, string> = {
  solid:
    'bg-[#2563EB] text-[#FFFFFF] border border-[#2563EB] shadow-[0_1px_2px_rgba(37,99,235,0.2)] hover:bg-[#1D4ED8] hover:border-[#1D4ED8] active:bg-[#1E40AF]',
  outline:
    'bg-[#FFFFFF] text-[#2563EB] border border-[#2563EB] hover:bg-[#EFF6FF] active:bg-[#DBEAFE]',
  soft:
    'bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE] hover:bg-[#DBEAFE] active:bg-[#BFDBFE]',
};

const sizeClasses: Record<NonNullable<PrimaryButtonProps['size']>, string> = {
  md: 'h-11 px-5 text-sm rounded-xl',
  lg: 'h-12 px-6 text-[15px] rounded-xl',
};

export const PrimaryButton = React.forwardRef<HTMLButtonElement, PrimaryButtonProps>(
  (
    {
      className,
      variant = 'solid',
      size = 'lg',
      fullWidth = true,
      type = 'button',
      children,
      ...props
    },
    ref,
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center justify-center gap-2 font-semibold transition-all duration-150 select-none',
          'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#2563EB]/20',
          'disabled:opacity-60 disabled:cursor-not-allowed',
          variantClasses[variant],
          sizeClasses[size],
          fullWidth && 'w-full',
          className,
        )}
        {...props}
      >
        {children}
      </button>
    );
  },
);

PrimaryButton.displayName = 'PrimaryButton';
