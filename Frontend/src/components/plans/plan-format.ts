export const formatPlanMoney = (amount: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);

export const formatPeriod = (months: number) => {
  if (months === 1) return 'month';
  if (months === 12) return 'year';
  return months % 12 === 0 ? `${months / 12} years` : `${months} months`;
};

export const formatPlanDate = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(
        new Date(value),
      )
    : '—';

export const ACTION_LABELS = { UPGRADE: 'Upgrade', DOWNGRADE: 'Downgrade', SWITCH: 'Switch' } as const;
