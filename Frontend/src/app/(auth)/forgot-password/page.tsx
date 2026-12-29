import type { Metadata } from 'next';
import { AuthShell } from '@/features/auth/components/auth-shell';
import { ForgotPasswordForm } from '@/features/auth/components/forgot-password-form';

export const metadata: Metadata = {
  title: 'Forgot Password',
  description: 'Reset your BillSphere account password.',
};

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      maxWidthClass="max-w-md"
      headerAction={{
        prompt: 'Remembered it?',
        label: 'Sign in',
        href: '/login',
      }}
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
