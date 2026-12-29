import React from 'react';
import { cn } from './cn';

export interface LabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  requiredMark?: boolean;
}

export function Label({ className, requiredMark, children, ...props }: LabelProps) {
  return (
    <label
      className={cn('block text-sm font-medium text-navy-800 mb-1.5', className)}
      {...props}
    >
      {children}
      {requiredMark && (
        <span className="ml-0.5 text-red-500" aria-hidden="true">
          *
        </span>
      )}
    </label>
  );
}
