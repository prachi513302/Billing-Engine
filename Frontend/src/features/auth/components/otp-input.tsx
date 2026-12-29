'use client';

import React, { useRef } from 'react';
import { cn } from '@/components/ui/cn';

export interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  disabled?: boolean;
  error?: boolean;
  autoFocus?: boolean;
  idPrefix?: string;
}

export function OtpInput({
  value,
  onChange,
  length = 6,
  disabled = false,
  error = false,
  autoFocus = false,
  idPrefix = 'otp-digit',
}: OtpInputProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, idx) => value[idx] ?? '');

  const focusIndex = (idx: number) => {
    const clamped = Math.max(0, Math.min(length - 1, idx));
    inputRefs.current[clamped]?.focus();
    inputRefs.current[clamped]?.select();
  };

  const handleChange = (idx: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      const next = digits.slice();
      next[idx] = '';
      onChange(next.join(''));
      return;
    }

    const next = digits.slice();
    for (let offset = 0; offset < cleaned.length && idx + offset < length; offset += 1) {
      next[idx + offset] = cleaned[offset];
    }
    onChange(next.join(''));

    const nextFocus = Math.min(length - 1, idx + cleaned.length);
    focusIndex(nextFocus);
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[idx]) {
        const next = digits.slice();
        next[idx] = '';
        onChange(next.join(''));
      } else if (idx > 0) {
        e.preventDefault();
        const next = digits.slice();
        next[idx - 1] = '';
        onChange(next.join(''));
        focusIndex(idx - 1);
      }
      return;
    }

    if (e.key === 'ArrowLeft' && idx > 0) {
      e.preventDefault();
      focusIndex(idx - 1);
      return;
    }

    if (e.key === 'ArrowRight' && idx < length - 1) {
      e.preventDefault();
      focusIndex(idx + 1);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (!pasted) return;
    onChange(pasted);
    focusIndex(Math.min(length - 1, pasted.length));
  };

  return (
    <div
      className="flex items-center justify-between gap-2 sm:gap-3"
      role="group"
      aria-label={`${length}-digit verification code`}
    >
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputRefs.current[idx] = el;
          }}
          id={`${idPrefix}-${idx}`}
          type="text"
          inputMode="numeric"
          autoComplete={idx === 0 ? 'one-time-code' : 'off'}
          autoFocus={autoFocus && idx === 0}
          maxLength={1}
          disabled={disabled}
          value={digit}
          onChange={(e) => handleChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={handlePaste}
          onFocus={(e) => e.currentTarget.select()}
          aria-label={`Digit ${idx + 1} of ${length}`}
          aria-invalid={error}
          className={cn(
            'h-12 w-full min-w-0 rounded-xl border bg-white text-center font-mono text-lg font-bold text-navy-900 shadow-sm transition-all duration-150',
            'focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400',
            error
              ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
              : 'border-slate-300 hover:border-slate-400 focus:border-brand-600 focus:ring-brand-600/20',
          )}
        />
      ))}
    </div>
  );
}
