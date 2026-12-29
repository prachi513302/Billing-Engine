'use client';

import React, { useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { AuthInput, AuthInputProps } from './auth-input';

export interface PasswordInputProps
  extends Omit<AuthInputProps, 'type' | 'rightElement' | 'icon' | 'label' | 'id'> {
  label?: string;
  id?: string;
  showLeftIcon?: boolean;
}

export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  (
    {
      label = 'Password',
      id = 'password',
      showLeftIcon = true,
      placeholder = 'Enter your password',
      ...props
    },
    ref,
  ) => {
    const [visible, setVisible] = useState(false);

    return (
      <AuthInput
        ref={ref}
        id={id}
        label={label}
        type={visible ? 'text' : 'password'}
        placeholder={placeholder}
        icon={showLeftIcon ? <Lock className="h-4 w-4" /> : undefined}
        rightElement={
          <button
            type="button"
            onClick={() => setVisible((prev) => !prev)}
            aria-label={visible ? 'Hide password' : 'Show password'}
            aria-pressed={visible}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#4B5563] hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30"
          >
            {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        }
        {...props}
      />
    );
  },
);

PasswordInput.displayName = 'PasswordInput';
