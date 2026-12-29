import { env } from '../../config/env';
import { escapeHtml } from '../../services/email.service';

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export type EmailTone = 'brand' | 'success' | 'warning' | 'danger' | 'neutral';

const TONE_STYLES: Record<EmailTone, { boxBg: string; boxBorder: string; accent: string }> = {
  brand: { boxBg: '#eff6ff', boxBorder: '#bfdbfe', accent: '#1e3a8a' },
  success: { boxBg: '#ecfdf5', boxBorder: '#a7f3d0', accent: '#047857' },
  warning: { boxBg: '#fffbeb', boxBorder: '#fde68a', accent: '#b45309' },
  danger: { boxBg: '#fef2f2', boxBorder: '#fecaca', accent: '#b91c1c' },
  neutral: { boxBg: '#f8fafc', boxBorder: '#e2e8f0', accent: '#334155' },
};

export function formatMoney(amount: number | string, currency = 'INR'): string {
  const num = Number(amount ?? 0);
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: 2,
    }).format(num);
  } catch {
    return `${currency || 'INR'} ${num.toFixed(2)}`;
  }
}

export function formatISTDateTime(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  return date.toLocaleString('en-IN', {
    timeZone: env.NOTIFICATION_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatISTDateKey(value: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: env.NOTIFICATION_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(value);
}

export function renderBrandedEmail(params: {
  subject: string;
  heading: string;
  greeting?: string;
  intro: string;
  rows?: Array<{ label: string; value: string }>;
  footer?: string;
  tone?: EmailTone;
}): RenderedEmail {
  const appName = env.APP_NAME;
  const tone = TONE_STYLES[params.tone ?? 'brand'];
  const greeting = params.greeting ?? 'Hello,';
  const rows = params.rows ?? [];

  const rowsHtml = rows.length
    ? `
      <div style="margin:0 0 20px;padding:16px 20px;background:${tone.boxBg};border:1px solid ${tone.boxBorder};border-radius:12px;font-size:13px;line-height:1.75;color:#0f172a;">
        ${rows
          .map(
            (r) =>
              `<p style="margin:0;"><strong>${escapeHtml(r.label)}:</strong> ${escapeHtml(r.value)}</p>`,
          )
          .join('')}
      </div>
    `
    : '';

  const footerText =
    params.footer ??
    `This is an automated notification from ${appName}.`;

  const html = `
    <div style="margin:0;padding:24px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;">
      <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;box-shadow:0 4px 12px rgba(15,23,42,0.04);">
        <div style="background:#1e3a8a;padding:22px 32px;text-align:center;">
          <h1 style="margin:0;font-size:20px;font-weight:700;color:#ffffff;letter-spacing:-0.01em;">${escapeHtml(appName)}</h1>
        </div>
        <div style="padding:32px;">
          <h2 style="margin:0 0 12px;font-size:20px;font-weight:700;color:${tone.accent};">${escapeHtml(params.heading)}</h2>
          <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">${escapeHtml(greeting)}</p>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#334155;">${escapeHtml(params.intro)}</p>
          ${rowsHtml}
          <p style="margin:0;font-size:12px;line-height:1.6;color:#64748b;">${escapeHtml(footerText)}</p>
        </div>
        <div style="padding:14px 32px;background:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;">
          <p style="margin:0;font-size:11px;color:#94a3b8;">&copy; ${new Date().getFullYear()} ${escapeHtml(appName)}. All rights reserved.</p>
        </div>
      </div>
    </div>
  `;

  const textLines = [
    greeting,
    '',
    params.intro,
    ...(rows.length ? ['', ...rows.map((r) => `${r.label}: ${r.value}`)] : []),
    '',
    footerText,
  ];

  return {
    subject: params.subject,
    html,
    text: textLines.join('\n'),
  };
}
