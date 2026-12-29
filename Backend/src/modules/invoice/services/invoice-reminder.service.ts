import { escapeHtml } from '../../../services/email.service';
import type { InvoiceSummaryDto } from '../invoice.types';
import { formatCurrency, formatShortDate } from '../invoice.utils';
import { InvoiceEmailDeps, sendInvoiceEmailViaBrevo } from './invoice-email.service';

export async function dispatchPaymentReminderEmail(
  params: {
    invoice: InvoiceSummaryDto;
    recipientEmail: string;
    reminderId?: string;
    subject?: string;
    message?: string;
  },
  deps: InvoiceEmailDeps = {},
) {
  const { invoice } = params;
  const amountText = formatCurrency(invoice.balanceDue, invoice.currency);
  const dueText = formatShortDate(invoice.dueDate);
  const subject =
    params.subject ||
    `Payment Reminder: Invoice ${invoice.invoiceNumber} (${amountText} due)`;

  const safeInvoiceNumber = escapeHtml(invoice.invoiceNumber);
  const safeBusinessName = escapeHtml(invoice.businessName);
  const safeAmountText = escapeHtml(amountText);
  const safeDueText = escapeHtml(dueText);
  const safeMessage = escapeHtml(
    params.message ||
      `This is a friendly reminder that invoice ${invoice.invoiceNumber} has an outstanding balance of ${amountText}.`,
  ).replace(/\n/g, '<br />');

  const html = `
    <div style="font-family: Arial, sans-serif; color: #0f172a; line-height: 1.5;">
      <h2 style="color: #DC2626;">Payment Reminder — ${safeInvoiceNumber}</h2>
      <p>Hello ${safeBusinessName},</p>
      <p>${safeMessage}</p>
      <div style="background: #FEF2F2; border: 1px solid #FECACA; border-radius: 8px; padding: 12px 16px; margin: 16px 0;">
        <p style="margin: 4px 0;"><strong>Invoice Number:</strong> ${safeInvoiceNumber}</p>
        <p style="margin: 4px 0;"><strong>Balance Due:</strong> ${safeAmountText}</p>
        <p style="margin: 4px 0;"><strong>Due Date:</strong> ${safeDueText}${invoice.daysOverdue > 0 ? ` (${invoice.daysOverdue} day(s) overdue)` : ''}</p>
      </div>
      <p style="font-size: 12px; color: #64748b;">If you have already completed payment, please disregard this notice.</p>
    </div>
  `;

  const result = await sendInvoiceEmailViaBrevo(
    {
      toEmail: params.recipientEmail,
      toName: invoice.businessName,
      subject,
      htmlContent: html,
      notificationType: 'INVOICE_REMINDER',
      reminderId: params.reminderId,
      metadata: {
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        balanceDue: invoice.balanceDue,
        currency: invoice.currency,
        daysOverdue: invoice.daysOverdue,
      },
    },
    deps,
  );

  return {
    subject,
    deliveryStatus: result.status,
    delivered: result.delivered,
    notificationId: result.notificationId,
    jobId: result.jobId,
  };
}
