'use client';

import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { z } from 'zod';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { useRefreshOfferings } from '@/hooks/business/useOfferings';
import { offeringImageUrl, offeringService } from '@/services/business/offering.service';
import type {
  AccessType,
  IntervalUnit,
  Offering,
  OfferingPayload,
} from '@/types/business/offering.types';
import { Modal } from './Modal';
import type { SectionConfig } from './sections';

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

const requiredName = z.string().trim().min(2, 'Name must be at least 2 characters.').max(160);
const requiredCategory = z.string().trim().min(2, 'Category is required.');
const requiredPrice = z
  .string()
  .regex(/^\d+(\.\d{1,2})?$/, 'Enter a price with at most 2 decimal places.')
  .refine((v) => Number(v) > 0, 'Price must be greater than 0.');

function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5 text-sm font-medium text-slate-700">
      <span>{label}</span>
      {children}
      {error ? (
        <span className="block text-xs font-normal text-red-600" role="alert">
          {error}
        </span>
      ) : (
        hint && <span className="block text-xs font-normal text-slate-500">{hint}</span>
      )}
    </label>
  );
}

export function OfferingFormDialog({
  config,
  offering,
  categories,
  onClose,
  onSaved,
}: {
  config: SectionConfig;
  offering: Offering | null;
  categories: string[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const { section, noun } = config;
  const refresh = useRefreshOfferings();
  // Set once a new record exists, so a failed image upload cannot create it twice.
  const [saved, setSaved] = useState(offering);
  const [values, setValues] = useState({
    name: offering?.name ?? '',
    description: offering?.description ?? '',
    category: offering?.category ?? '',
    features: offering?.features.join('\n') ?? '',
    status: offering?.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
    price: offering?.price?.toString() ?? '',
    billingIntervalUnit: offering?.billingIntervalUnit ?? 'MONTH',
    billingIntervalCount: String(offering?.billingIntervalCount ?? 1),
    availableFrom: offering?.availableFrom ?? '',
    availableUntil: offering?.availableUntil ?? '',
    accessType: offering?.accessType ?? 'LIFETIME',
    accessDurationDays: offering?.accessDurationDays?.toString() ?? '',
  });
  const [image, setImage] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});

  const payload = (): OfferingPayload => ({
    name: values.name,
    description: values.description,
    features: values.features
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean),
    status: values.status as OfferingPayload['status'],
    ...(config.hasCategory ? { category: values.category } : {}),
    ...(section === 'free-trials'
      ? {
          availableFrom: values.availableFrom || null,
          availableUntil: values.availableUntil || null,
        }
      : { price: values.price }),
    ...(section === 'subscription-plans'
      ? {
          billingIntervalUnit: values.billingIntervalUnit as IntervalUnit,
          billingIntervalCount: values.billingIntervalCount,
        }
      : {}),
    ...(section === 'one-time'
      ? {
          accessType: values.accessType as AccessType,
          accessDurationDays:
            values.accessType === 'FIXED_DURATION' ? values.accessDurationDays || null : null,
        }
      : {}),
  });

  const save = useMutation({
    mutationFn: async () => {
      const record = saved
        ? await offeringService.update(section, saved.id, payload())
        : await offeringService.create(section, payload());
      setSaved(record);
      if (image) await offeringService.uploadImage(section, record.id, image);
      else if (removeImage && record.imageUrl) {
        await offeringService.removeImage(section, record.id);
      }
    },
    onSuccess: () => onSaved(offering ? 'Changes saved.' : `The ${noun} was added.`),
    onSettled: () => refresh(),
  });

  const failure = save.isError ? extractAuthError(save.error) : null;
  const error = (field: string) => clientErrors[field] || failure?.fieldErrors[field];
  const bind = (field: keyof typeof values) => ({
    value: values[field],
    disabled: save.isPending,
    onChange: (
      e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
    ) => {
      setValues((prev) => ({ ...prev, [field]: e.target.value }));
      setClientErrors((prev) => ({ ...prev, [field]: '' }));
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (save.isPending) return;
    const checks: Array<[string, z.ZodType, string]> = [['name', requiredName, values.name]];
    if (config.hasCategory) checks.push(['category', requiredCategory, values.category]);
    if (section !== 'free-trials') checks.push(['price', requiredPrice, values.price]);
    const found: Record<string, string> = {};
    for (const [field, schema, value] of checks) {
      const result = schema.safeParse(value);
      if (!result.success) found[field] = result.error.issues[0].message;
    }
    if (values.accessType === 'FIXED_DURATION' && section === 'one-time') {
      if (!/^[1-9]\d*$/.test(values.accessDurationDays)) {
        found.accessDurationDays = 'Enter how many days access lasts.';
      }
    }
    setClientErrors(found);
    if (Object.keys(found).length === 0) save.mutate();
  };

  const currentImage = saved?.imageUrl && !removeImage && !image ? saved.imageUrl : null;

  return (
    <Modal
      title={`${offering ? 'Edit' : 'Add'} ${noun}`}
      busy={save.isPending}
      onClose={onClose}
      className="max-w-2xl"
    >
      <form noValidate onSubmit={submit} className="space-y-4">
        {failure && <Alert variant="error">{failure.message}</Alert>}

        <Field label={config.nameLabel} error={error('name')}>
          <Input {...bind('name')} maxLength={160} />
        </Field>
        <Field label="Description" error={error('description')}>
          <Textarea {...bind('description')} maxLength={2000} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          {config.hasCategory && (
            <Field label="Category" error={error('category')}>
              <Input {...bind('category')} list="offering-categories" maxLength={80} />
              <datalist id="offering-categories">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </Field>
          )}
          {section !== 'free-trials' && (
            <Field
              label="Price (INR)"
              error={error('price')}
              hint={
                offering && section === 'subscription-plans'
                  ? 'A new price does not change what existing subscribers pay.'
                  : undefined
              }
            >
              <Input {...bind('price')} type="number" min="0" step="0.01" />
            </Field>
          )}
          {section === 'subscription-plans' && (
            <>
              <Field label="Billing Interval" error={error('billingIntervalUnit')}>
                <Select
                  {...bind('billingIntervalUnit')}
                  options={[
                    { value: 'MONTH', label: 'Monthly' },
                    { value: 'YEAR', label: 'Yearly' },
                  ]}
                />
              </Field>
              <Field
                label="Bill every"
                error={error('billingIntervalCount')}
                hint={`Number of ${values.billingIntervalUnit === 'YEAR' ? 'years' : 'months'} per charge`}
              >
                <Input {...bind('billingIntervalCount')} type="number" min="1" max="36" />
              </Field>
            </>
          )}
          {section === 'free-trials' && (
            <>
              <Field label="Trial Duration" hint="Fixed for every free trial.">
                <Input value="14 days" disabled readOnly />
              </Field>
              <div className="hidden sm:block" />
              <Field label="Available from (optional)" error={error('availableFrom')}>
                <Input {...bind('availableFrom')} type="date" />
              </Field>
              <Field label="Available until (optional)" error={error('availableUntil')}>
                <Input {...bind('availableUntil')} type="date" />
              </Field>
            </>
          )}
          {section === 'one-time' && (
            <>
              <Field label="Access Validity" error={error('accessType')}>
                <Select
                  {...bind('accessType')}
                  options={[
                    { value: 'LIFETIME', label: 'Lifetime' },
                    { value: 'FIXED_DURATION', label: 'Fixed Duration' },
                    { value: 'SERVICE_DELIVERY', label: 'Service Delivery' },
                  ]}
                />
              </Field>
              {values.accessType === 'FIXED_DURATION' && (
                <Field label="Access duration (days)" error={error('accessDurationDays')}>
                  <Input {...bind('accessDurationDays')} type="number" min="1" />
                </Field>
              )}
            </>
          )}
          <Field label="Status">
            <Select
              {...bind('status')}
              options={[
                { value: 'ACTIVE', label: 'Active' },
                { value: 'INACTIVE', label: 'Inactive' },
              ]}
            />
          </Field>
        </div>

        <Field label="Features & benefits" error={error('features')} hint="One per line, up to 30.">
          <Textarea {...bind('features')} rows={5} />
        </Field>

        {config.hasImage && (
          <div className="space-y-2">
            <Field label="Image" error={error('image')} hint="PNG, JPEG, WebP or GIF, up to 2 MB.">
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                disabled={save.isPending}
                className="block w-full text-sm text-slate-600"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  if (file && file.size > MAX_IMAGE_BYTES) {
                    e.target.value = '';
                    setImage(null);
                    setClientErrors((prev) => ({ ...prev, image: 'The image is over 2 MB.' }));
                    return;
                  }
                  setImage(file);
                  setClientErrors((prev) => ({ ...prev, image: '' }));
                }}
              />
            </Field>
            {currentImage && (
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={offeringImageUrl(currentImage)}
                  alt=""
                  className="h-16 w-16 rounded-lg border border-slate-200 object-cover"
                />
                <Button variant="ghost" size="sm" onClick={() => setRemoveImage(true)}>
                  Remove image
                </Button>
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button variant="outline" size="sm" disabled={save.isPending} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="sm" isLoading={save.isPending}>
            {save.isPending ? 'Saving...' : 'Save'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
