'use client';

import { useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Loader2, Send } from 'lucide-react';
import { z } from 'zod';
import { Alert } from '@/components/ui/alert';
import { cn } from '@/components/ui/cn';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { useStorefrontContact } from '@/hooks/useStorefront';

const contactSchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your full name (at least 2 characters).').max(120),
  email: z.string().trim().email('Please enter a valid email address.').max(255),
  phone: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => !v || /^\+?[0-9][0-9\s\-()]{6,18}[0-9]$/.test(v),
      'Please enter a valid phone number (7–15 digits).',
    ),
  subject: z.string().trim().max(160).optional(),
  message: z
    .string()
    .trim()
    .min(10, 'Please include a message of at least 10 characters.')
    .max(2000, 'Please keep your message under 2000 characters.'),
  website: z.string().max(256).optional(),
});

const INITIAL_VALUES = {
  fullName: '',
  email: '',
  phone: '',
  subject: '',
  message: '',
  website: '',
};

export function StorefrontContactForm({
  slug,
  businessName,
}: {
  slug: string;
  businessName: string;
}) {
  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submittedName, setSubmittedName] = useState<string | null>(null);
  const mutation = useStorefrontContact(slug);

  const handleChange = (field: keyof typeof INITIAL_VALUES, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (mutation.isError) mutation.reset();
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const parsed = contactSchema.safeParse(values);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      setErrors(fieldErrors);
      return;
    }

    setErrors({});
    try {
      await mutation.mutateAsync({
        fullName: parsed.data.fullName,
        email: parsed.data.email,
        ...(parsed.data.phone ? { phone: parsed.data.phone } : {}),
        ...(parsed.data.subject ? { subject: parsed.data.subject } : {}),
        message: parsed.data.message,
        website: parsed.data.website,
      });
      setSubmittedName(parsed.data.fullName);
    } catch (err) {
      const { fieldErrors } = extractAuthError(err);
      setErrors(fieldErrors);
    }
  };

  if (submittedName) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        role="status"
        aria-live="polite"
        className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-8 text-center shadow-card sm:p-10"
      >
        <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
          <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
        </span>
        <h2 className="mt-5 text-2xl font-bold text-navy-900">Message sent</h2>
        <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-slate-600">
          Thank you, <span className="font-semibold text-navy-900">{submittedName}</span>. Your
          inquiry has been sent to <span className="font-semibold text-navy-900">{businessName}</span>.
        </p>
        <button
          type="button"
          onClick={() => {
            setValues(INITIAL_VALUES);
            setSubmittedName(null);
            mutation.reset();
          }}
          className="mt-6 inline-flex h-10 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-navy-800 transition-colors hover:bg-slate-50"
        >
          Send another message
        </button>
      </motion.div>
    );
  }

  const inputClass = (hasError: boolean) =>
    cn(
      'mt-1.5 block h-11 w-full rounded-xl border bg-white px-3.5 text-sm text-navy-900 placeholder:text-slate-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/35',
      hasError ? 'border-rose-400 focus-visible:ring-rose-500/30' : 'border-slate-300 focus-visible:border-brand-600',
    );

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-card sm:p-8"
    >
      <h2 className="text-xl font-bold text-navy-900">Send us a message</h2>
      <p className="mt-1.5 text-sm text-slate-600">
        Have a question for {businessName}? Fill out the form below and we&apos;ll get back to you.
      </p>

      {mutation.isError && (
        <div className="mt-5">
          <Alert variant="error">{extractAuthError(mutation.error).message}</Alert>
        </div>
      )}

      {/* Hidden honeypot field for spam protection */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="store-contact-website">Leave this field blank</label>
        <input
          id="store-contact-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={values.website}
          onChange={(e) => handleChange('website', e.target.value)}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="store-contact-name" className="block text-sm font-medium text-navy-800">
            Full name <span className="text-rose-500">*</span>
          </label>
          <input
            id="store-contact-name"
            name="fullName"
            type="text"
            autoComplete="name"
            required
            value={values.fullName}
            onChange={(e) => handleChange('fullName', e.target.value)}
            placeholder="Your full name"
            className={inputClass(Boolean(errors.fullName))}
          />
          {errors.fullName && <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.fullName}</p>}
        </div>

        <div>
          <label htmlFor="store-contact-email" className="block text-sm font-medium text-navy-800">
            Email address <span className="text-rose-500">*</span>
          </label>
          <input
            id="store-contact-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={values.email}
            onChange={(e) => handleChange('email', e.target.value)}
            placeholder="you@example.com"
            className={inputClass(Boolean(errors.email))}
          />
          {errors.email && <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.email}</p>}
        </div>

        <div>
          <label htmlFor="store-contact-phone" className="block text-sm font-medium text-navy-800">
            Phone number
          </label>
          <input
            id="store-contact-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            value={values.phone}
            onChange={(e) => handleChange('phone', e.target.value)}
            placeholder="+91 98765 43210"
            className={inputClass(Boolean(errors.phone))}
          />
          {errors.phone && <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.phone}</p>}
        </div>

        <div>
          <label htmlFor="store-contact-subject" className="block text-sm font-medium text-navy-800">
            Subject
          </label>
          <input
            id="store-contact-subject"
            name="subject"
            type="text"
            value={values.subject}
            onChange={(e) => handleChange('subject', e.target.value)}
            placeholder="How can we help?"
            className={inputClass(Boolean(errors.subject))}
          />
          {errors.subject && <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.subject}</p>}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="store-contact-message" className="block text-sm font-medium text-navy-800">
            Message <span className="text-rose-500">*</span>
          </label>
          <textarea
            id="store-contact-message"
            name="message"
            rows={5}
            required
            value={values.message}
            onChange={(e) => handleChange('message', e.target.value)}
            placeholder="Tell us about what you are looking for..."
            className={cn(
              'mt-1.5 block w-full resize-y rounded-xl border bg-white px-3.5 py-3 text-sm text-navy-900 placeholder:text-slate-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/35',
              errors.message
                ? 'border-rose-400 focus-visible:ring-rose-500/30'
                : 'border-slate-300 focus-visible:border-brand-600',
            )}
          />
          {errors.message && <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.message}</p>}
        </div>
      </div>

      <div className="mt-6 flex justify-end">
        <motion.button
          type="submit"
          disabled={mutation.isPending}
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.98 }}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 text-sm font-semibold text-white shadow-[0_8px_20px_-8px_rgba(37,99,235,0.6)] transition-colors hover:bg-brand-700 disabled:opacity-60"
        >
          {mutation.isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Sending...</span>
            </>
          ) : (
            <>
              <span>Send Message</span>
              <Send className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </motion.button>
      </div>
    </form>
  );
}
