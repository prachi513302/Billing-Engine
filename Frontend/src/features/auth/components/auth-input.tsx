'use client';

import React from 'react';
import { cn } from '@/components/ui/cn';

export interface AuthInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  id: string;
  icon?: React.ReactNode;
  rightElement?: React.ReactNode;
  hint?: string;
  error?: string;
  optionalLabel?: boolean;
  containerClassName?: string;
}

export const AuthInput = React.forwardRef<HTMLInputElement, AuthInputProps>(
  (
    {
      label,
      id,
      icon,
      rightElement,
      hint,
      error,
      optionalLabel = false,
      required,
      className,
      containerClassName,
      ...props
    },
    ref,
  ) => {
    const errorId = error ? `${id}-error` : undefined;
    const hintId = hint && !error ? `${id}-hint` : undefined;

    return (
      <div className={cn('space-y-1.5', containerClassName)}>
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={id}
            className="block text-sm font-medium text-[#000000] leading-none"
          >
            {label}
            {required && (
              <span className="ml-0.5 text-[#2563EB]" aria-hidden="true">
                *
              </span>
            )}
          </label>
          {optionalLabel && (
            <span className="text-xs font-normal text-[#000000]">Optional</span>
          )}
        </div>

        <div className="relative flex items-center group">
          {icon && (
            <span
              className={cn(
                'pointer-events-none absolute left-3.5 flex items-center transition-colors',
                error
                  ? 'text-[#1D4ED8]'
                  : 'text-[#4B5563] group-focus-within:text-[#2563EB]',
              )}
              aria-hidden="true"
            >
              {icon}
            </span>
          )}

          <input
            ref={ref}
            id={id}
            required={required}
            aria-invalid={error ? true : undefined}
            aria-describedby={errorId ?? hintId}
            className={cn(
              'block w-full h-11 rounded-xl border bg-[#FFFFFF] text-sm text-[#000000] placeholder:text-[#6B7280]',
              'shadow-[0_1px_2px_rgba(37,99,235,0.03)] transition-all duration-150',
              error
                ? 'border-[#1D4ED8] focus:outline-none focus:bg-[#FFFFFF] focus:border-[#1D4ED8] focus:ring-4 focus:ring-[#2563EB]/15'
                : 'border-[#DBEAFE] hover:border-[#93C5FD] focus:outline-none focus:bg-[#FFFFFF] focus:border-[#2563EB] focus:ring-4 focus:ring-[#2563EB]/15',
              'disabled:bg-[#FFFFFF] disabled:text-[#6B7280] disabled:cursor-not-allowed',
              icon ? 'pl-10' : 'pl-3.5',
              rightElement ? 'pr-11' : 'pr-3.5',
              className,
            )}
            {...props}
          />

          {rightElement && (
            <div className="absolute right-1.5 flex items-center">{rightElement}</div>
          )}
        </div>

        {error && (
          <p id={errorId} className="text-xs font-medium text-[#1D4ED8]" role="alert">
            {error}
          </p>
        )}
        {hint && !error && (
          <p id={hintId} className="text-xs text-[#000000]">
            {hint}
          </p>
        )}
      </div>
    );
  },
);

AuthInput.displayName = 'AuthInput';
