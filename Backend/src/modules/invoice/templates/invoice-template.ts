import type { InvoiceDetailsDto } from '../invoice.types';
import { formatCurrency, formatShortDate } from '../invoice.utils';

const PAGE_MARGIN = 48;
const CONTENT_WIDTH = 595.28 - PAGE_MARGIN * 2; // A4 width ~595pt

export function resolveSnapshotForPdf(details: InvoiceDetailsDto) {
  const { invoice, business, snapshot } = details;
  return {
    platform: snapshot?.platform ?? {
      businessName: 'BillSphere Billing Engine',
      address: 'Mumbai, Maharashtra, India',
      email: 'billing@billsphere.local',
      phone: '+91 90000 00000',
      gstin: null,
      state: 'Maharashtra',
      logoUrl: null,
      bankDetails: null,
      paymentInstructions: null,
      footer: 'Thank you for your business!',
      termsAndConditions: 'Payment is due within the stated payment terms.',
      authorizedSignatory: 'Authorized Signatory',
      accentColor: '#2563EB',
    },
    business: snapshot?.business ?? business,
    invoice,
  };
}

function drawHeader(
  doc: PDFKit.PDFDocument,
  platform: ReturnType<typeof resolveSnapshotForPdf>['platform'],
  invoiceNumber: string,
  status: string,
): number {
  const accent = platform.accentColor || '#2563EB';
  doc.save();
  doc.rect(0, 0, doc.page.width, 8).fill(accent);
  doc.restore();

  const startY = 38;
  doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(18).text(platform.businessName, PAGE_MARGIN, startY, {
    width: CONTENT_WIDTH * 0.6,
  });

  doc.fillColor('#475569').font('Helvetica').fontSize(9);
  let leftY = doc.y + 4;
  doc.text(platform.address, PAGE_MARGIN, leftY, { width: CONTENT_WIDTH * 0.58 });
  leftY = doc.y + 2;
  doc.text(`Email: ${platform.email}  |  Phone: ${platform.phone}`, PAGE_MARGIN, leftY);
  if (platform.gstin) {
    leftY = doc.y + 2;
    doc.text(`GSTIN: ${platform.gstin}`, PAGE_MARGIN, leftY);
  }
  const leftEndY = doc.y;

  // Right side: TAX INVOICE + Status pill
  doc.fillColor(accent).font('Helvetica-Bold').fontSize(20).text('TAX INVOICE', PAGE_MARGIN, startY, {
    width: CONTENT_WIDTH,
    align: 'right',
  });
  doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(10).text(invoiceNumber, PAGE_MARGIN, doc.y + 2, {
    width: CONTENT_WIDTH,
    align: 'right',
  });

  const badgeColors: Record<string, string> = {
    PAID: '#059669',
    OVERDUE: '#DC2626',
    CANCELLED: '#DC2626',
    PARTIALLY_PAID: '#D97706',
    UNPAID: '#D97706',
    DRAFT: '#64748B',
    ISSUED: accent,
  };
  const badgeBg = badgeColors[status] ?? '#64748B';
  const badgeText = status.replace(/_/g, ' ');
  const badgeWidth = Math.max(72, badgeText.length * 6.5 + 18);
  const badgeX = doc.page.width - PAGE_MARGIN - badgeWidth;
  const badgeY = doc.y + 6;
  doc.save();
  doc.roundedRect(badgeX, badgeY, badgeWidth, 18, 9).fill(badgeBg);
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8).text(badgeText, badgeX, badgeY + 5, {
    width: badgeWidth,
    align: 'center',
  });
  doc.restore();

  const headerEndY = Math.max(leftEndY, badgeY + 24) + 14;
  doc.moveTo(PAGE_MARGIN, headerEndY).lineTo(doc.page.width - PAGE_MARGIN, headerEndY).strokeColor('#E2E8F0').lineWidth(1).stroke();
  return headerEndY + 14;
}

function drawMetaAndBillTo(
  doc: PDFKit.PDFDocument,
  y: number,
  data: ReturnType<typeof resolveSnapshotForPdf>,
): number {
  const { invoice, business } = data;
  const colWidth = CONTENT_WIDTH / 2 - 10;

  // Left: Bill To
  doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(8).text('BILL TO', PAGE_MARGIN, y);
  doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(11).text(business.name, PAGE_MARGIN, doc.y + 3, {
    width: colWidth,
  });
  doc.fillColor('#334155').font('Helvetica').fontSize(9);
  if (business.address) {
    doc.text(`${business.address}`, PAGE_MARGIN, doc.y + 2, { width: colWidth });
  }
  doc.text(`${business.city}, ${business.state}, ${business.country}`, PAGE_MARGIN, doc.y + 2, {
    width: colWidth,
  });
  doc.text(`Email: ${business.email}`, PAGE_MARGIN, doc.y + 2, { width: colWidth });
  if (business.gstin) {
    doc.text(`GSTIN: ${business.gstin}`, PAGE_MARGIN, doc.y + 2, { width: colWidth });
  }
  const leftEnd = doc.y;

  // Right: Invoice Metadata
  const rightX = PAGE_MARGIN + colWidth + 20;
  doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(8).text('INVOICE DETAILS', rightX, y);
  let ry = doc.y + 5;
  const metaRows: Array<[string, string]> = [
    ['Invoice Date:', formatShortDate(invoice.invoiceDate)],
    ['Due Date:', formatShortDate(invoice.dueDate)],
    [
      'Billing Period:',
      invoice.billingPeriodStart && invoice.billingPeriodEnd
        ? `${formatShortDate(invoice.billingPeriodStart)} - ${formatShortDate(invoice.billingPeriodEnd)}`
        : '—',
    ],
    ['Currency:', invoice.currency],
    ...(invoice.subscriptionNumber ? [['Subscription:', invoice.subscriptionNumber] as [string, string]] : []),
  ];

  for (const [label, value] of metaRows) {
    doc.fillColor('#64748B').font('Helvetica').fontSize(9).text(label, rightX, ry, { width: 92 });
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(9).text(value, rightX + 94, ry, {
      width: colWidth - 94,
    });
    ry += 15;
  }

  return Math.max(leftEnd, ry) + 18;
}

function drawItemsTableHeader(doc: PDFKit.PDFDocument, y: number, accent: string): number {
  doc.save();
  doc.roundedRect(PAGE_MARGIN, y, CONTENT_WIDTH, 24, 4).fill(accent);
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8.5);
  doc.text('DESCRIPTION', PAGE_MARGIN + 8, y + 8, { width: 190 });
  doc.text('QTY', PAGE_MARGIN + 200, y + 8, { width: 42, align: 'right' });
  doc.text('UNIT PRICE', PAGE_MARGIN + 246, y + 8, { width: 72, align: 'right' });
  doc.text('DISCOUNT', PAGE_MARGIN + 322, y + 8, { width: 62, align: 'right' });
  doc.text('TAX', PAGE_MARGIN + 388, y + 8, { width: 52, align: 'right' });
  doc.text('AMOUNT', PAGE_MARGIN + 444, y + 8, { width: 48, align: 'right' });
  doc.restore();
  return y + 28;
}

function drawFooter(
  doc: PDFKit.PDFDocument,
  pageNumber: number,
  totalPages: number,
  footerText: string,
): void {
  const footerY = doc.page.height - 34;
  doc.save();
  doc.moveTo(PAGE_MARGIN, footerY - 8).lineTo(doc.page.width - PAGE_MARGIN, footerY - 8).strokeColor('#E2E8F0').lineWidth(0.7).stroke();
  doc.fillColor('#64748B').font('Helvetica').fontSize(8).text(footerText, PAGE_MARGIN, footerY, {
    width: CONTENT_WIDTH - 90,
  });
  doc.text(`Page ${pageNumber} of ${totalPages}`, PAGE_MARGIN, footerY, {
    width: CONTENT_WIDTH,
    align: 'right',
  });
  doc.restore();
}

export function renderInvoicePdf(doc: PDFKit.PDFDocument, details: InvoiceDetailsDto): void {
  const data = resolveSnapshotForPdf(details);
  const { platform, invoice } = data;
  const accent = platform.accentColor || '#2563EB';
  const currency = invoice.currency || 'INR';

  let y = drawHeader(doc, platform, invoice.invoiceNumber, invoice.effectiveStatus);
  y = drawMetaAndBillTo(doc, y, data);
  y = drawItemsTableHeader(doc, y, accent);

  const pageBottomLimit = doc.page.height - 130;

  details.items.forEach((item, index) => {
    const labelText = item.description ? `${item.name}\n${item.description}` : item.name;
    const textHeight = doc.font('Helvetica').fontSize(8.5).heightOfString(labelText, { width: 190 });
    const rowHeight = Math.max(24, textHeight + 10);

    if (y + rowHeight > pageBottomLimit) {
      doc.addPage();
      y = 42;
      y = drawItemsTableHeader(doc, y, accent);
    }

    if (index % 2 === 1) {
      doc.save();
      doc.rect(PAGE_MARGIN, y - 2, CONTENT_WIDTH, rowHeight).fill('#F8FAFC');
      doc.restore();
    }

    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(8.5).text(item.name, PAGE_MARGIN + 8, y + 3, {
      width: 190,
    });
    if (item.description) {
      doc.fillColor('#64748B').font('Helvetica').fontSize(7.5).text(item.description, PAGE_MARGIN + 8, doc.y + 1, {
        width: 190,
      });
    }

    doc.fillColor('#0F172A').font('Helvetica').fontSize(8.5);
    doc.text(String(item.quantity), PAGE_MARGIN + 200, y + 4, { width: 42, align: 'right' });
    doc.text(formatCurrency(item.unitPrice, currency).replace(`${currency} `, ''), PAGE_MARGIN + 246, y + 4, {
      width: 72,
      align: 'right',
    });
    doc.text(formatCurrency(item.discountAmount, currency).replace(`${currency} `, ''), PAGE_MARGIN + 322, y + 4, {
      width: 62,
      align: 'right',
    });
    doc.text(`${item.taxRate}%`, PAGE_MARGIN + 388, y + 4, { width: 52, align: 'right' });
    doc.font('Helvetica-Bold').text(formatCurrency(item.totalAmount, currency).replace(`${currency} `, ''), PAGE_MARGIN + 444, y + 4, {
      width: 48,
      align: 'right',
    });

    y += rowHeight;
    doc.moveTo(PAGE_MARGIN, y).lineTo(doc.page.width - PAGE_MARGIN, y).strokeColor('#E2E8F0').lineWidth(0.5).stroke();
  });

  y += 18;
  if (y + 190 > doc.page.height - 50) {
    doc.addPage();
    y = 48;
  }

  // Financial Summary (Right) + Payment/Terms (Left)
  const summaryX = PAGE_MARGIN + CONTENT_WIDTH - 220;
  let sy = y;
  const summaryRows: Array<{ label: string; value: string; bold?: boolean; highlight?: boolean }> = [
    { label: 'Subtotal', value: formatCurrency(invoice.subtotal, currency) },
    { label: 'Discount', value: `- ${formatCurrency(invoice.discountAmount, currency)}` },
    { label: 'Taxable Amount', value: formatCurrency(invoice.taxableAmount, currency) },
  ];

  if (invoice.taxType === 'CGST_SGST') {
    summaryRows.push({ label: 'CGST', value: formatCurrency(invoice.cgstAmount, currency) });
    summaryRows.push({ label: 'SGST', value: formatCurrency(invoice.sgstAmount, currency) });
  } else if (invoice.taxType === 'IGST') {
    summaryRows.push({ label: 'IGST', value: formatCurrency(invoice.igstAmount, currency) });
  }
  summaryRows.push({ label: 'Total Tax', value: formatCurrency(invoice.taxAmount, currency) });
  summaryRows.push({ label: 'Grand Total', value: formatCurrency(invoice.totalAmount, currency), bold: true, highlight: true });
  if (invoice.creditedAmount > 0) {
    summaryRows.push({ label: 'Credits Applied', value: `- ${formatCurrency(invoice.creditedAmount, currency)}` });
  }
  summaryRows.push({ label: 'Amount Paid', value: formatCurrency(invoice.paidAmount, currency) });
  summaryRows.push({ label: 'Balance Due', value: formatCurrency(invoice.balanceDue, currency), bold: true });

  for (const row of summaryRows) {
    if (row.highlight) {
      doc.save();
      doc.roundedRect(summaryX - 8, sy - 4, 228, 22, 4).fill('#EFF6FF');
      doc.restore();
    }
    doc
      .fillColor(row.highlight ? '#1E3A8A' : '#334155')
      .font(row.bold ? 'Helvetica-Bold' : 'Helvetica')
      .fontSize(row.bold ? 9.5 : 8.5)
      .text(row.label, summaryX, sy, { width: 100 });
    doc
      .fillColor(row.highlight ? '#1E3A8A' : '#0F172A')
      .font(row.bold ? 'Helvetica-Bold' : 'Helvetica')
      .fontSize(row.bold ? 9.5 : 8.5)
      .text(row.value, summaryX + 102, sy, { width: 110, align: 'right' });
    sy += row.highlight ? 24 : 16;
  }

  // Left: Bank details / payment instructions / notes
  let ly = y;
  const leftWidth = CONTENT_WIDTH - 245;
  if (platform.paymentInstructions) {
    doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(8).text('PAYMENT INSTRUCTIONS', PAGE_MARGIN, ly);
    doc.fillColor('#334155').font('Helvetica').fontSize(8.5).text(platform.paymentInstructions, PAGE_MARGIN, doc.y + 3, { width: leftWidth });
    ly = doc.y + 10;
  }
  if (platform.bankDetails) {
    doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(8).text('BANK DETAILS', PAGE_MARGIN, ly);
    doc.fillColor('#334155').font('Helvetica').fontSize(8.5).text(platform.bankDetails, PAGE_MARGIN, doc.y + 3, { width: leftWidth });
    ly = doc.y + 10;
  }
  if (invoice.notes) {
    doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(8).text('NOTES', PAGE_MARGIN, ly);
    doc.fillColor('#334155').font('Helvetica').fontSize(8.5).text(invoice.notes, PAGE_MARGIN, doc.y + 3, { width: leftWidth });
    ly = doc.y + 10;
  }

  const termsText = invoice.termsAndConditions || platform.termsAndConditions;
  const sigY = Math.max(ly, sy) + 18;
  if (termsText) {
    doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(8).text('TERMS & CONDITIONS', PAGE_MARGIN, sigY);
    doc.fillColor('#475569').font('Helvetica').fontSize(8).text(termsText, PAGE_MARGIN, doc.y + 3, {
      width: CONTENT_WIDTH - 160,
    });
  }

  // Signature block
  const sigX = doc.page.width - PAGE_MARGIN - 140;
  const lineY = sigY + 34;
  doc.moveTo(sigX, lineY).lineTo(sigX + 140, lineY).strokeColor('#94A3B8').lineWidth(0.8).stroke();
  doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(8.5).text(platform.authorizedSignatory, sigX, lineY + 4, {
    width: 140,
    align: 'center',
  });
  doc.fillColor('#64748B').font('Helvetica').fontSize(7.5).text(platform.businessName, sigX, doc.y + 1, {
    width: 140,
    align: 'center',
  });

  // Add footers across all buffered pages
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i += 1) {
    doc.switchToPage(i);
    drawFooter(doc, i - range.start + 1, range.count, platform.footer || 'Thank you for your business!');
  }
}
