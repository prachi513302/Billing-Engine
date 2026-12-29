import nodemailer, { Transporter } from 'nodemailer';
import type { Attachment } from 'nodemailer/lib/mailer';
import { env } from '../config/env';
import { logger } from '../config/logger';

export interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  fromEmail: string;
  fromName: string;
  secure: boolean;
}

export interface SendEmailInput {
  to: string;
  toName?: string | null;
  subject: string;
  html: string;
  text?: string;
  attachments?: Attachment[];
}

export interface EmailDeliveryInfo {
  provider: 'brevo-smtp' | 'brevo-api';
  messageId?: string;
}

export interface TrySendEmailResult {
  success: boolean;
  provider?: 'brevo-smtp' | 'brevo-api';
  messageId?: string;
  error?: string;
  errorCode?: string;
}

let smtpTransporter: Transporter | null = null;

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getSmtpConfig(): SmtpConfig | null {
  const host = (env.SMTP_HOST || env.SMTP_SERVER || '').trim();
  const port = env.SMTP_PORT;
  const user = (env.SMTP_USER || '').trim();
  const pass = (env.SMTP_PASS || '').trim();
  const fromEmail = (env.SMTP_FROM_EMAIL || env.BREVO_SENDER_EMAIL).trim();
  const fromName = (env.SMTP_FROM_NAME || env.BREVO_SENDER_NAME).trim();
  const secure = env.SMTP_SECURE !== undefined ? env.SMTP_SECURE : port === 465;

  if (!host || !user || !pass) {
    return null;
  }

  return { host, port, user, pass, fromEmail, fromName, secure };
}

export function isEmailProviderConfigured(): boolean {
  return Boolean(getSmtpConfig() || env.BREVO_API_KEY);
}

export function getSmtpTransporter(): Transporter | null {
  const cfg = getSmtpConfig();
  if (!cfg) {
    return null;
  }

  if (!smtpTransporter) {
    smtpTransporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      requireTLS: !cfg.secure && cfg.port === 587,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
      auth: {
        user: cfg.user,
        pass: cfg.pass,
      },
    });
  }

  return smtpTransporter;
}

export async function verifyEmailTransporter(): Promise<boolean> {
  const transporter = getSmtpTransporter();
  if (!transporter) {
    return false;
  }
  await transporter.verify();
  return true;
}

export async function closeEmailTransporter(): Promise<void> {
  if (smtpTransporter) {
    smtpTransporter.close();
    smtpTransporter = null;
  }
}

/**
 * Sends an email via Brevo SMTP (Nodemailer), falling back to Brevo REST API
 * when SMTP is not configured. Throws on delivery failure so BullMQ workers
 * can retry with exponential backoff.
 */
export async function sendEmail(input: SendEmailInput): Promise<EmailDeliveryInfo> {
  const toEmail = input.to.trim();
  if (!toEmail) {
    throw new Error('Recipient email address is required.');
  }

  const recipientDomain = toEmail.split('@')[1] ?? 'unknown';
  const smtpCfg = getSmtpConfig();
  const transporter = getSmtpTransporter();

  if (smtpCfg && transporter) {
    const fromAddress = smtpCfg.fromName
      ? `"${smtpCfg.fromName.replace(/"/g, '')}" <${smtpCfg.fromEmail}>`
      : smtpCfg.fromEmail;
    const toAddress = input.toName
      ? `"${input.toName.replace(/"/g, '')}" <${toEmail}>`
      : toEmail;

    const info = await transporter.sendMail({
      from: fromAddress,
      to: toAddress,
      subject: input.subject,
      html: input.html,
      ...(input.text ? { text: input.text } : {}),
      ...(input.attachments?.length ? { attachments: input.attachments } : {}),
    });

    logger.info(
      {
        recipientDomain,
        subject: input.subject,
        provider: 'brevo-smtp',
        messageId: info.messageId,
      },
      'Outbound email dispatched via Brevo SMTP',
    );

    return {
      provider: 'brevo-smtp',
      messageId: info.messageId,
    };
  }

  if (!env.BREVO_API_KEY) {
    throw new Error(
      'Email provider is not configured. Please set Brevo SMTP credentials or BREVO_API_KEY.',
    );
  }

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': env.BREVO_API_KEY,
    },
    body: JSON.stringify({
      sender: {
        email: env.BREVO_SENDER_EMAIL,
        name: env.BREVO_SENDER_NAME,
      },
      to: [{ email: toEmail, ...(input.toName ? { name: input.toName } : {}) }],
      subject: input.subject,
      htmlContent: input.html,
      ...(input.text ? { textContent: input.text } : {}),
    }),
  });

  if (!response.ok) {
    throw new Error(`Brevo email API returned status ${response.status}`);
  }

  const data = (await response.json().catch(() => ({}))) as { messageId?: string };

  logger.info(
    {
      recipientDomain,
      subject: input.subject,
      provider: 'brevo-api',
      messageId: data.messageId,
    },
    'Outbound email dispatched via Brevo API',
  );

  return {
    provider: 'brevo-api',
    messageId: data.messageId,
  };
}

/**
 * Non-throwing wrapper around `sendEmail` for direct/synchronous callers.
 */
export async function trySendEmail(input: SendEmailInput): Promise<TrySendEmailResult> {
  try {
    const info = await sendEmail(input);
    return {
      success: true,
      provider: info.provider,
      messageId: info.messageId,
    };
  } catch (err) {
    const errorCode = (err as { code?: string } | null)?.code;
    const errorMessage = err instanceof Error ? err.message : String(err);

    logger.error(
      {
        recipientDomain: input.to.split('@')[1] ?? 'unknown',
        subject: input.subject,
        errorCode,
        errorMessage,
      },
      'Failed to dispatch outbound email',
    );

    return {
      success: false,
      error: errorMessage,
      errorCode,
    };
  }
}

export function buildNotificationEmailHtml(params: {
  title: string;
  bodyText: string;
  greeting?: string;
  footerText?: string;
}): string {
  const safeAppName = escapeHtml(env.APP_NAME);
  const safeTitle = escapeHtml(params.title);
  const safeGreeting = params.greeting ? escapeHtml(params.greeting) : 'Hello,';
  const safeBody = escapeHtml(params.bodyText).replace(/\n/g, '<br />');
  const safeFooter = params.footerText
    ? escapeHtml(params.footerText)
    : `This notification was sent by ${safeAppName}.`;

  return `
    <div style="margin:0;padding:24px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;">
      <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;box-shadow:0 4px 12px rgba(15,23,42,0.04);">
        <div style="background:#0f172a;padding:22px 32px;text-align:center;">
          <h1 style="margin:0;font-size:20px;font-weight:700;color:#ffffff;letter-spacing:-0.01em;">${safeAppName}</h1>
        </div>
        <div style="padding:32px;">
          <h2 style="margin:0 0 12px;font-size:20px;font-weight:700;color:#0f172a;">${safeTitle}</h2>
          <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#334155;">${safeGreeting}</p>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#334155;">${safeBody}</p>
          <p style="margin:0;font-size:12px;line-height:1.6;color:#64748b;">${safeFooter}</p>
        </div>
        <div style="padding:16px 32px;background:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;">
          <p style="margin:0;font-size:12px;color:#94a3b8;">&copy; ${new Date().getFullYear()} ${safeAppName}. All rights reserved.</p>
        </div>
      </div>
    </div>
  `;
}
