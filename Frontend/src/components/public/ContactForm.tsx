'use client';

import { useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '@/components/ui/cn';

type Topic =
  | 'General Inquiry'
  | 'Sales & Enterprise Pricing'
  | 'Billing & GST Setup'
  | 'Technical Support';

interface FormValues {
  fullName: string;
  email: string;
  company: string;
  topic: Topic;
  message: string;
}

type FormErrors = Partial<Record<keyof FormValues, string>>;

const INITIAL_VALUES: FormValues = {
  fullName: '',
  email: '',
  company: '',
  topic: 'General Inquiry',
  message: '',
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ContactForm() {
  const [values, setValues] = useState<FormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitted, setSubmitted] = useState(false);

  const handleChange = <K extends keyof FormValues>(
    field: K,
    value: FormValues[K],
  ) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (values.fullName.trim().length < 2) {
      next.fullName = 'Please enter your full name (at least 2 characters).';
    }
    if (!EMAIL_RE.test(values.email.trim())) {
      next.email = 'Please enter a valid work email address.';
    }
    if (values.message.trim().length < 10) {
      next.message = 'Please include a short message (at least 10 characters).';
    }
    return next;
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    setErrors({});
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        role="status"
        aria-live="polite"
        className="rounded-3xl border border-emerald-200 bg-emerald-50/60 p-8 text-center shadow-sm sm:p-10"
      >
        <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
          <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
        </span>
        <h2 className="mt-5 text-2xl font-bold text-navy-900">
          Message received
        </h2>
        <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-slate-600">
          Thank you, <span className="font-semibold text-navy-900">{values.fullName}</span>.
          Our team has logged your inquiry regarding{' '}
          <span className="font-semibold text-navy-900">{values.topic}</span>{' '}
          and will reply to{' '}
          <span className="font-semibold text-navy-900">{values.email}</span>{' '}
          within one business day.
        </p>
        <button
          type="button"
          onClick={() => {
            setValues(INITIAL_VALUES);
            setSubmitted(false);
          }}
          className="mt-6 inline-flex h-10 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-navy-800 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40"
        >
          Send another message
        </button>
      </motion.div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.14)] sm:p-8"
    >
      <h2 className="text-xl font-bold text-navy-900">Send us a message</h2>
      <p className="mt-1.5 text-sm text-slate-600">
        Tell us a bit about your team and billing needs.
      </p>

      <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="contact-full-name"
            className="block text-sm font-medium text-navy-800"
          >
            Full name <span className="text-rose-500">*</span>
          </label>
          <input
            id="contact-full-name"
            name="fullName"
            type="text"
            autoComplete="name"
            required
            value={values.fullName}
            onChange={(e) => handleChange('fullName', e.target.value)}
            aria-invalid={errors.fullName ? 'true' : undefined}
            aria-describedby={errors.fullName ? 'contact-full-name-error' : undefined}
            placeholder="Ananya Sharma"
            className={cn(
              'mt-1.5 block h-11 w-full rounded-xl border bg-white px-3.5 text-sm text-navy-900 placeholder:text-slate-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/35',
              errors.fullName
                ? 'border-rose-400 focus-visible:ring-rose-500/30'
                : 'border-slate-300 focus-visible:border-brand-600',
            )}
          />
          {errors.fullName && (
            <p
              id="contact-full-name-error"
              className="mt-1.5 text-xs font-medium text-rose-600"
            >
              {errors.fullName}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="contact-email"
            className="block text-sm font-medium text-navy-800"
          >
            Work email <span className="text-rose-500">*</span>
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={values.email}
            onChange={(e) => handleChange('email', e.target.value)}
            aria-invalid={errors.email ? 'true' : undefined}
            aria-describedby={errors.email ? 'contact-email-error' : undefined}
            placeholder="ananya@company.com"
            className={cn(
              'mt-1.5 block h-11 w-full rounded-xl border bg-white px-3.5 text-sm text-navy-900 placeholder:text-slate-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/35',
              errors.email
                ? 'border-rose-400 focus-visible:ring-rose-500/30'
                : 'border-slate-300 focus-visible:border-brand-600',
            )}
          />
          {errors.email && (
            <p
              id="contact-email-error"
              className="mt-1.5 text-xs font-medium text-rose-600"
            >
              {errors.email}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="contact-company"
            className="block text-sm font-medium text-navy-800"
          >
            Company name
          </label>
          <input
            id="contact-company"
            name="company"
            type="text"
            autoComplete="organization"
            value={values.company}
            onChange={(e) => handleChange('company', e.target.value)}
            placeholder="Northstar Cloud Pvt Ltd"
            className="mt-1.5 block h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-navy-900 placeholder:text-slate-400 transition-colors focus-visible:border-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/35"
          />
        </div>

        <div>
          <label
            htmlFor="contact-topic"
            className="block text-sm font-medium text-navy-800"
          >
            Topic
          </label>
          <select
            id="contact-topic"
            name="topic"
            value={values.topic}
            onChange={(e) => handleChange('topic', e.target.value as Topic)}
            className="mt-1.5 block h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-navy-900 transition-colors focus-visible:border-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/35"
          >
            <option value="General Inquiry">General Inquiry</option>
            <option value="Sales & Enterprise Pricing">
              Sales &amp; Enterprise Pricing
            </option>
            <option value="Billing & GST Setup">Billing &amp; GST Setup</option>
            <option value="Technical Support">Technical Support</option>
          </select>
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="contact-message"
            className="block text-sm font-medium text-navy-800"
          >
            Message <span className="text-rose-500">*</span>
          </label>
          <textarea
            id="contact-message"
            name="message"
            rows={5}
            required
            value={values.message}
            onChange={(e) => handleChange('message', e.target.value)}
            aria-invalid={errors.message ? 'true' : undefined}
            aria-describedby={errors.message ? 'contact-message-error' : undefined}
            placeholder="Tell us about your monthly invoice volume, subscription plans, or questions..."
            className={cn(
              'mt-1.5 block w-full rounded-xl border bg-white px-3.5 py-3 text-sm text-navy-900 placeholder:text-slate-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/35 resize-y',
              errors.message
                ? 'border-rose-400 focus-visible:ring-rose-500/30'
                : 'border-slate-300 focus-visible:border-brand-600',
            )}
          />
          {errors.message && (
            <p
              id="contact-message-error"
              className="mt-1.5 text-xs font-medium text-rose-600"
            >
              {errors.message}
            </p>
          )}
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">
          Demo form — messages are validated locally without modifying backend
          data.
        </p>
        <motion.button
          type="submit"
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.98 }}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 text-sm font-semibold text-white shadow-[0_8px_20px_-8px_rgba(37,99,235,0.6)] transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/45 focus-visible:ring-offset-2"
        >
          <span>Send Message</span>
          <Send className="h-4 w-4" aria-hidden="true" />
        </motion.button>
      </div>
    </form>
  );
}
