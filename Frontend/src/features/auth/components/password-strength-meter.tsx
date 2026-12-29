'use client';

import React from 'react';
import { Check, X } from 'lucide-react';
import { cn } from '@/components/ui/cn';
import { evaluatePasswordStrength } from '../utils/auth.utils';

export function PasswordStrengthMeter({ password }: { password: string }) {
  if (!password) return null;

  const strength = evaluatePasswordStrength(password);
  const requirements = [
    { ok: strength.checks.minLength, label: '8+ characters' },
    { ok: strength.checks.uppercase, label: 'Uppercase letter' },
    { ok: strength.checks.lowercase, label: 'Lowercase letter' },
    { ok: strength.checks.number, label: 'Number' },
    { ok: strength.checks.special, label: 'Special character' },
  ];

  return (
    <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50/80 p-3 space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-navy-700">Password strength</span>
        <span className="font-semibold text-navy-900">{strength.label}</span>
      </div>
      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className={cn(
              'h-1.5 rounded-full transition-colors duration-200',
              idx <= strength.score && password.length > 0
                ? strength.colorClass
                : 'bg-slate-200',
            )}
          />
        ))}
      </div>
      <ul className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px]">
        {requirements.map((req) => (
          <li
            key={req.label}
            className={cn(
              'inline-flex items-center gap-1',
              req.ok ? 'text-emerald-700' : 'text-slate-500',
            )}
          >
            {req.ok ? (
              <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
            ) : (
              <X className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
            )}
            <span>{req.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
