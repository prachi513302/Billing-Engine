import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import type { InvoiceDetailsDto } from '../invoice.types';
import { renderInvoicePdf } from '../templates/invoice-template';

const STORAGE_DIR = path.resolve(process.cwd(), 'storage', 'invoices');

function ensureStorageDir(): void {
  if (!fs.existsSync(STORAGE_DIR)) {
    fs.mkdirSync(STORAGE_DIR, { recursive: true });
  }
}

export function sanitizePdfFilename(invoiceNumber: string): string {
  const clean = invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${clean}.pdf`;
}

export function getStoredPdfPath(invoiceNumber: string): string {
  return path.join(STORAGE_DIR, sanitizePdfFilename(invoiceNumber));
}

export function generateInvoicePdfBuffer(details: InvoiceDetailsDto): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 48,
        bufferPages: true,
        info: {
          Title: `Invoice ${details.invoice.invoiceNumber}`,
          Author: details.snapshot?.platform.businessName ?? 'BillSphere Billing Engine',
          Subject: `Platform Billing Invoice for ${details.business.name}`,
        },
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      renderInvoicePdf(doc, details);
      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

export async function generateAndStoreInvoicePdf(
  details: InvoiceDetailsDto,
): Promise<{ filePath: string; pdfUrl: string; buffer: Buffer }> {
  ensureStorageDir();
  const buffer = await generateInvoicePdfBuffer(details);
  const filePath = getStoredPdfPath(details.invoice.invoiceNumber);
  await fs.promises.writeFile(filePath, buffer);
  return {
    filePath,
    pdfUrl: `/api/admin/invoices/${details.invoice.id}/pdf`,
    buffer,
  };
}

export function hasStoredPdf(invoiceNumber: string): boolean {
  return fs.existsSync(getStoredPdfPath(invoiceNumber));
}
