import React from 'react';
import { AuthLayout } from './auth-layout';

export interface AuthShellProps {
  children: React.ReactNode;
  maxWidthClass?: string;
  headerAction?: {
    prompt: string;
    label: string;
    href: string;
  };
}

/**
 * Compatibility wrapper so existing route layouts render the new AuthLayout
 * without modifying any route files.
 */
export function AuthShell({ children, maxWidthClass = 'max-w-md' }: AuthShellProps) {
  return <AuthLayout maxWidthClass={maxWidthClass}>{children}</AuthLayout>;
}
