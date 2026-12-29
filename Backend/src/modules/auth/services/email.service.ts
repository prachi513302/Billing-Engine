import { env } from '../../../config/env';
import { logger } from '../../../config/logger';
import {
  escapeHtml,
  isEmailProviderConfigured,
  trySendEmail,
} from '../../../services/email.service';
import { defaultNotificationRepository } from '../../notifications/notification.repository';
import { defaultNotificationService } from '../../notifications/notification.service';

export { isEmailProviderConfigured };

export interface CustomerInvitationEmailPayload {
  toEmail: string;
  toName?: string | null;
  businessName: string;
  invitationUrl: string;
  expiresAt: Date;
}

export interface PasswordResetOtpEmailPayload {
  toEmail: string;
  toName?: string | null;
  otpCode: string;
  expiresInMinutes: number;
}

export interface EmailService {
  sendCustomerInvitation(payload: CustomerInvitationEmailPayload): Promise<boolean>;
  sendPasswordResetOtp(payload: PasswordResetOtpEmailPayload): Promise<boolean>;
}

function buildPasswordResetOtpEmail(payload: PasswordResetOtpEmailPayload): {
  subject: string;
  html: string;
  text: string;
} {
  const safeName = payload.toName ? escapeHtml(payload.toName) : '';
  const safeOtp = escapeHtml(payload.otpCode);
  const safeAppName = escapeHtml(env.APP_NAME);
  const greeting = safeName ? `Hi ${safeName},` : 'Hello,';
  const subject = `${payload.otpCode} is your ${env.APP_NAME} password reset code`;

  const html = `
    <div style="margin:0;padding:24px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;">
      <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;box-shadow:0 4px 12px rgba(15,23,42,0.04);">
        <div style="background:#0f172a;padding:24px 32px;text-align:center;">
          <h1 style="margin:0;font-size:20px;font-weight:700;color:#ffffff;letter-spacing:-0.01em;">${safeAppName}</h1>
        </div>
        <div style="padding:32px;">
          <h2 style="margin:0 0 12px;font-size:20px;font-weight:700;color:#0f172a;">Reset your password</h2>
          <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#334155;">${greeting}</p>
          <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#334155;">
            We received a request to reset the password for your ${safeAppName} account. Enter the verification code below to continue:
          </p>
          <div style="margin:0 0 24px;padding:20px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;text-align:center;">
            <span style="display:inline-block;font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:32px;font-weight:700;letter-spacing:10px;color:#1d4ed8;padding-left:10px;">
              ${safeOtp}
            </span>
          </div>
          <p style="margin:0 0 12px;font-size:13px;line-height:1.6;color:#475569;">
            This verification code will expire in <strong>${payload.expiresInMinutes} minutes</strong>. For your security, never share this code with anyone.
          </p>
          <p style="margin:0;font-size:13px;line-height:1.6;color:#64748b;">
            If you did not request a password reset, you can safely ignore this email. Your password will remain unchanged.
          </p>
        </div>
        <div style="padding:16px 32px;background:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;">
          <p style="margin:0;font-size:12px;color:#94a3b8;">&copy; ${new Date().getFullYear()} ${safeAppName}. All rights reserved.</p>
        </div>
      </div>
    </div>
  `;

  const text = [
    `${greeting}`,
    '',
    `We received a request to reset your ${env.APP_NAME} password.`,
    `Your verification code is: ${payload.otpCode}`,
    '',
    `This code expires in ${payload.expiresInMinutes} minutes. Do not share it with anyone.`,
    '',
    `If you did not request this, you can safely ignore this email.`,
  ].join('\n');

  return { subject, html, text };
}

export const defaultEmailService: EmailService = {
  async sendCustomerInvitation(payload) {
    const subject = `Invitation from ${payload.businessName} – ${env.APP_NAME}`;
    const html = `
      <div style="font-family: Arial, sans-serif; color: #0f172a;">
        <h2>You're invited to ${escapeHtml(payload.businessName)} on ${escapeHtml(env.APP_NAME)}</h2>
        <p>${payload.toName ? `Hi ${escapeHtml(payload.toName)},` : 'Hello,'}</p>
        <p>${escapeHtml(payload.businessName)} has invited you to create your customer account on ${escapeHtml(env.APP_NAME)}.</p>
        <p><a href="${escapeHtml(payload.invitationUrl)}" style="color: #2563EB; font-weight: 600;">Accept Invitation &amp; Create Account</a></p>
        <p style="font-size: 12px; color: #64748b;">This invitation expires on ${payload.expiresAt.toUTCString()}.</p>
      </div>
    `;

    if (env.ENABLE_REDIS) {
      try {
        await defaultNotificationService.enqueueEmailNotification({
          type: 'CUSTOMER_INVITATION',
          to: payload.toEmail,
          toName: payload.toName,
          subject,
          html,
          metadata: {
            businessName: payload.businessName,
            expiresAt: payload.expiresAt.toISOString(),
          },
          jobName: 'customer-invitation',
        });
        return true;
      } catch (err) {
        logger.error(
          { error: err instanceof Error ? err.message : String(err) },
          'Failed to enqueue customer invitation email in BullMQ',
        );
        return false;
      }
    }

    const tracking = await defaultNotificationRepository
      .create({
        type: 'CUSTOMER_INVITATION',
        recipientEmail: payload.toEmail,
        recipientName: payload.toName,
        subject,
        payload: { deliveryMode: 'direct' },
      })
      .catch(() => null);

    const result = await trySendEmail({
      to: payload.toEmail,
      toName: payload.toName,
      subject,
      html,
    });

    if (tracking) {
      await (result.success
        ? defaultNotificationRepository.markSent(tracking.id, {
            provider: result.provider ?? 'brevo-smtp',
            messageId: result.messageId,
            attempts: 1,
          })
        : defaultNotificationRepository.markFailed(tracking.id, {
            error: result.error ?? 'Email delivery failed',
            attempts: 1,
          })
      ).catch(() => null);
    }
    return result.success;
  },

  async sendPasswordResetOtp(payload) {
    const { subject, html, text } = buildPasswordResetOtpEmail(payload);

    // Record notification without storing the raw OTP code or OTP-bearing subject
    const tracking = await defaultNotificationRepository.create({
      type: 'PASSWORD_RESET_OTP',
      channel: 'EMAIL',
      recipientEmail: payload.toEmail,
      recipientName: payload.toName,
      subject: `${env.APP_NAME} password reset verification code`,
      payload: {
        expiresInMinutes: payload.expiresInMinutes,
        deliveryMode: 'direct',
      },
      status: 'PENDING',
    });

    const result = await trySendEmail({
      to: payload.toEmail,
      toName: payload.toName,
      subject,
      html,
      text,
    });

    if (result.success) {
      await defaultNotificationRepository.markSent(tracking.id, {
        provider: result.provider ?? 'brevo-smtp',
        messageId: result.messageId,
        attempts: 1,
      });
      return true;
    }

    await defaultNotificationRepository.markFailed(tracking.id, {
      error: result.error ?? 'Email delivery failed',
      attempts: 1,
    });
    return false;
  },
};
