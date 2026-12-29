'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  LockKeyhole,
  Mail,
  MailCheck,
  RefreshCw,
} from 'lucide-react';
import { ApiClientError } from '@/lib/api-client';
import { cn } from '@/components/ui/cn';
import {
  useForgotPassword,
  useResetPassword,
  useVerifyResetOtp,
} from '../hooks/use-auth';
import { extractAuthError } from '../utils/auth.utils';
import {
  forgotPasswordFormSchema,
  resetPasswordFormSchema,
  verifyResetOtpFormSchema,
  zodErrorsToRecord,
} from '../validations/auth.schema';
import { AuthInput } from './auth-input';
import { OtpInput } from './otp-input';
import { PasswordInput } from './password-input';
import { PasswordStrengthMeter } from './password-strength-meter';
import { PrimaryButton } from './primary-button';

type ResetStep = 'email' | 'otp' | 'reset' | 'success';

const FLOW_STEPS: Array<{ id: Exclude<ResetStep, 'success'>; label: string }> = [
  { id: 'email', label: 'Email' },
  { id: 'otp', label: 'Verify OTP' },
  { id: 'reset', label: 'New Password' },
];

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function ForgotPasswordForm() {
  const forgotPasswordMutation = useForgotPassword();
  const verifyOtpMutation = useVerifyResetOtp();
  const resetPasswordMutation = useResetPassword();

  const [step, setStep] = useState<ResetStep>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [resendCooldown, setResendCooldown] = useState(0);
  const [otpExpiresIn, setOtpExpiresIn] = useState(0);
  const [otpExhausted, setOtpExhausted] = useState(false);
  const [resetSessionExpired, setResetSessionExpired] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (step !== 'otp' || resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, resendCooldown]);

  useEffect(() => {
    if (step !== 'otp' || otpExpiresIn <= 0) return;
    const timer = window.setInterval(() => {
      setOtpExpiresIn((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, otpExpiresIn]);

  const clearFieldError = (field: string) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const resetToEmailStep = () => {
    setStep('email');
    setOtp('');
    setResetToken('');
    setNewPassword('');
    setConfirmPassword('');
    setOtpExhausted(false);
    setResetSessionExpired(false);
    setFieldErrors({});
    setFormError(null);
    setStatusMessage(null);
  };

  const handleRequestOtp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    setStatusMessage(null);

    const parsed = forgotPasswordFormSchema.safeParse({ email });
    if (!parsed.success) {
      setFieldErrors(zodErrorsToRecord(parsed.error.issues));
      return;
    }

    setFieldErrors({});
    const normalizedEmail = parsed.data.email.toLowerCase();

    try {
      const { message, data } = await forgotPasswordMutation.mutateAsync({
        email: normalizedEmail,
      });
      setEmail(data.email || normalizedEmail);
      setOtp('');
      setOtpExhausted(false);
      setResendCooldown(data.resendAfterSeconds);
      setOtpExpiresIn(data.expiresInSeconds);
      setStatusMessage(message);
      setStep('otp');
    } catch (err) {
      const { message, fieldErrors: serverFields } = extractAuthError(err);
      setFieldErrors(serverFields);
      setFormError(message);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || forgotPasswordMutation.isPending) return;
    setFormError(null);
    setStatusMessage(null);

    try {
      const { message, data } = await forgotPasswordMutation.mutateAsync({ email });
      setOtp('');
      setOtpExhausted(false);
      setResendCooldown(data.resendAfterSeconds);
      setOtpExpiresIn(data.expiresInSeconds);
      setStatusMessage(message);
    } catch (err) {
      const { message } = extractAuthError(err);
      setFormError(message);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    setStatusMessage(null);

    const parsed = verifyResetOtpFormSchema.safeParse({ email, otp });
    if (!parsed.success) {
      setFieldErrors(zodErrorsToRecord(parsed.error.issues));
      return;
    }

    setFieldErrors({});

    try {
      const { message, data } = await verifyOtpMutation.mutateAsync(parsed.data);
      setResetToken(data.resetToken);
      setResetSessionExpired(false);
      setStatusMessage(message);
      setStep('reset');
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.code === 'OTP_MAX_ATTEMPTS_EXCEEDED' || err.code === 'OTP_EXPIRED') {
          setOtpExhausted(true);
          setOtp('');
        }
      }
      const { message, fieldErrors: serverFields } = extractAuthError(err);
      setFieldErrors(serverFields);
      setFormError(message);
    }
  };

  const handleResetPassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    setStatusMessage(null);

    const parsed = resetPasswordFormSchema.safeParse({
      newPassword,
      confirmPassword,
    });
    if (!parsed.success) {
      setFieldErrors(zodErrorsToRecord(parsed.error.issues));
      return;
    }

    setFieldErrors({});

    try {
      await resetPasswordMutation.mutateAsync({
        resetToken,
        newPassword: parsed.data.newPassword,
        confirmPassword: parsed.data.confirmPassword,
      });
      setResetToken('');
      setOtp('');
      setNewPassword('');
      setConfirmPassword('');
      setStatusMessage(null);
      setStep('success');
    } catch (err) {
      if (
        err instanceof ApiClientError &&
        (err.code === 'INVALID_RESET_TOKEN' || err.code === 'RESET_TOKEN_EXPIRED')
      ) {
        setResetSessionExpired(true);
      }
      const { message, fieldErrors: serverFields } = extractAuthError(err);
      setFieldErrors(serverFields);
      setFormError(message);
    }
  };

  const activeStepIndex = FLOW_STEPS.findIndex((s) => s.id === step);

  return (
    <div className="w-full rounded-2xl border border-[#DBEAFE] bg-[#FFFFFF] p-7 sm:p-9 shadow-[0_12px_40px_-16px_rgba(37,99,235,0.16),0_2px_8px_-2px_rgba(37,99,235,0.06)]">
      {step !== 'success' && (
        <div
          className="mb-6 flex items-center justify-between gap-2"
          aria-label="Password reset progress"
        >
          {FLOW_STEPS.map((item, idx) => {
            const isActive = item.id === step;
            const isCompleted = activeStepIndex > idx;

            return (
              <React.Fragment key={item.id}>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={cn(
                      'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors',
                      isCompleted
                        ? 'bg-[#2563EB] text-white'
                        : isActive
                          ? 'border-2 border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                          : 'border border-slate-300 bg-white text-slate-400',
                    )}
                    aria-current={isActive ? 'step' : undefined}
                  >
                    {isCompleted ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : idx + 1}
                  </span>
                  <span
                    className={cn(
                      'truncate text-xs font-medium',
                      isActive || isCompleted ? 'text-navy-900' : 'text-slate-400',
                    )}
                  >
                    {item.label}
                  </span>
                </div>
                {idx < FLOW_STEPS.length - 1 && (
                  <div
                    className={cn(
                      'h-px flex-1 transition-colors',
                      activeStepIndex > idx ? 'bg-[#2563EB]' : 'bg-[#DBEAFE]',
                    )}
                    aria-hidden="true"
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
      )}

      {step === 'email' && (
        <>
          <div className="mb-6 space-y-2 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] text-[#2563EB]">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-navy-900">
              Forgot password?
            </h1>
            <p className="text-sm leading-relaxed text-[#475569]">
              Enter your registered email address and we&apos;ll send you a 6-digit verification code to reset your password.
            </p>
          </div>

          {formError && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleRequestOtp} noValidate className="space-y-4">
            <AuthInput
              id="forgot-email"
              name="email"
              type="email"
              label="Email Address"
              placeholder="alex@acmecorp.com"
              autoComplete="email"
              autoFocus
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                clearFieldError('email');
              }}
              error={fieldErrors.email}
              disabled={forgotPasswordMutation.isPending}
              icon={<Mail className="h-4 w-4" />}
            />

            <PrimaryButton
              type="submit"
              size="md"
              disabled={forgotPasswordMutation.isPending}
              className="mt-2"
            >
              {forgotPasswordMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              <span>
                {forgotPasswordMutation.isPending ? 'Sending Code...' : 'Send Verification Code'}
              </span>
              {!forgotPasswordMutation.isPending && (
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              )}
            </PrimaryButton>
          </form>

          <div className="mt-6 text-center">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2563EB] hover:text-[#1D4ED8] transition-colors"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Sign In</span>
            </Link>
          </div>
        </>
      )}

      {step === 'otp' && (
        <>
          <div className="mb-6 space-y-2 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] text-[#2563EB]">
              <MailCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-navy-900">
              Enter verification code
            </h1>
            <p className="text-sm leading-relaxed text-[#475569]">
              We sent a 6-digit code to{' '}
              <span className="font-semibold text-navy-900 break-all">{email}</span>.
            </p>
          </div>

          {statusMessage && !formError && (
            <div
              role="status"
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-sm text-[#1D4ED8]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#2563EB]" aria-hidden="true" />
              <span>{statusMessage}</span>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleVerifyOtp} noValidate className="space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-navy-900">6-digit code</span>
                <span
                  className={cn(
                    'font-mono font-medium',
                    otpExpiresIn > 0 ? 'text-[#475569]' : 'text-red-600',
                  )}
                >
                  {otpExpiresIn > 0
                    ? `Expires in ${formatCountdown(otpExpiresIn)}`
                    : 'Code expired'}
                </span>
              </div>
              <OtpInput
                value={otp}
                onChange={(nextValue) => {
                  setOtp(nextValue);
                  clearFieldError('otp');
                  if (formError) setFormError(null);
                }}
                disabled={verifyOtpMutation.isPending || otpExhausted}
                error={Boolean(fieldErrors.otp)}
                autoFocus
              />
              {fieldErrors.otp && (
                <p className="text-xs font-medium text-[#1D4ED8]" role="alert">
                  {fieldErrors.otp}
                </p>
              )}
            </div>

            <PrimaryButton
              type="submit"
              size="md"
              disabled={
                verifyOtpMutation.isPending ||
                forgotPasswordMutation.isPending ||
                otpExhausted ||
                otp.length !== 6
              }
            >
              {verifyOtpMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              <span>{verifyOtpMutation.isPending ? 'Verifying...' : 'Verify Code'}</span>
              {!verifyOtpMutation.isPending && (
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              )}
            </PrimaryButton>
          </form>

          <div className="mt-5 flex flex-col items-center gap-3 text-center text-sm">
            <div className="text-[#475569]">
              Didn&apos;t receive the code?{' '}
              {resendCooldown > 0 ? (
                <span className="font-medium text-slate-500">
                  Resend in <span className="font-mono">{resendCooldown}s</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={forgotPasswordMutation.isPending}
                  className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:text-[#1D4ED8] disabled:opacity-60 transition-colors"
                >
                  {forgotPasswordMutation.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Resend Code</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={resetToEmailStep}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#2563EB] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Use a different email address</span>
            </button>
          </div>
        </>
      )}

      {step === 'reset' && (
        <>
          <div className="mb-6 space-y-2 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] text-[#2563EB]">
              <LockKeyhole className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-navy-900">
              Set new password
            </h1>
            <p className="text-sm leading-relaxed text-[#475569]">
              Choose a strong new password for{' '}
              <span className="font-semibold text-navy-900 break-all">{email}</span>.
            </p>
          </div>

          {statusMessage && !formError && (
            <div
              role="status"
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-sm text-[#1D4ED8]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#2563EB]" aria-hidden="true" />
              <span>{statusMessage}</span>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="mb-5 space-y-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
                <span>{formError}</span>
              </div>
              {resetSessionExpired && (
                <button
                  type="button"
                  onClick={resetToEmailStep}
                  className="text-xs font-semibold text-red-800 underline hover:text-red-900"
                >
                  Request a new verification code
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleResetPassword} noValidate className="space-y-4">
            <div>
              <PasswordInput
                id="reset-new-password"
                name="newPassword"
                label="New Password"
                placeholder="Create a strong password"
                autoComplete="new-password"
                autoFocus
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  clearFieldError('newPassword');
                }}
                error={fieldErrors.newPassword}
                disabled={resetPasswordMutation.isPending || resetSessionExpired}
              />
              <PasswordStrengthMeter password={newPassword} />
            </div>

            <PasswordInput
              id="reset-confirm-password"
              name="confirmPassword"
              label="Confirm New Password"
              placeholder="Re-enter your new password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                clearFieldError('confirmPassword');
              }}
              error={fieldErrors.confirmPassword}
              disabled={resetPasswordMutation.isPending || resetSessionExpired}
            />

            <PrimaryButton
              type="submit"
              size="md"
              disabled={resetPasswordMutation.isPending || resetSessionExpired}
              className="mt-2"
            >
              {resetPasswordMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              <span>
                {resetPasswordMutation.isPending ? 'Updating Password...' : 'Reset Password'}
              </span>
              {!resetPasswordMutation.isPending && (
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              )}
            </PrimaryButton>
          </form>

          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={resetToEmailStep}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#2563EB] transition-colors"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Start over</span>
            </button>
          </div>
        </>
      )}

      {step === 'success' && (
        <div className="space-y-5 text-center py-2">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-navy-900">
              Password updated
            </h1>
            <p className="text-sm leading-relaxed text-[#475569]">
              Your password has been reset successfully. For your security, any previous active sessions have been signed out.
            </p>
          </div>
          <Link
            href="/login?reset=success"
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(37,99,235,0.2)] transition-colors hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#2563EB]/20"
          >
            <span>Sign In with New Password</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}
