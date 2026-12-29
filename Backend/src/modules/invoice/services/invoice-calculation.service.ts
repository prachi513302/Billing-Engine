import type { TaxType } from '../invoice.types';
import { roundMoney } from '../invoice.utils';
import type { InvoiceItemInput } from '../invoice.validation';

export interface CalculatedLineItem {
  name: string;
  description: string | null;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  taxRate: number;
  taxableAmount: number;
  taxAmount: number;
  totalAmount: number;
  sortOrder: number;
}

export interface CalculatedInvoiceTotals {
  items: CalculatedLineItem[];
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxType: TaxType;
  taxAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalAmount: number;
}

export function resolveTaxType(
  platformState: string,
  businessState: string,
  explicitTaxType?: TaxType,
): TaxType {
  if (explicitTaxType) return explicitTaxType;
  const p = platformState.trim().toLowerCase();
  const b = businessState.trim().toLowerCase();
  if (!p || !b) return 'CGST_SGST';
  return p === b ? 'CGST_SGST' : 'IGST';
}

export function calculateInvoiceTotals(
  rawItems: InvoiceItemInput[],
  taxType: TaxType,
  invoiceDiscountAmount = 0,
): CalculatedInvoiceTotals {
  let subtotal = 0;
  let lineDiscountSum = 0;
  let rawTaxSum = 0;

  const items: CalculatedLineItem[] = rawItems.map((item, idx) => {
    const quantity = roundMoney(item.quantity);
    const unitPrice = roundMoney(item.unitPrice);
    const gross = roundMoney(quantity * unitPrice);
    const lineDiscount = roundMoney(Math.min(Math.max(0, item.discountAmount ?? 0), gross));
    const lineTaxable = roundMoney(gross - lineDiscount);
    const effectiveRate = taxType === 'NONE' ? 0 : roundMoney(Math.max(0, item.taxRate ?? 0));
    const lineTax = roundMoney((lineTaxable * effectiveRate) / 100);
    const lineTotal = roundMoney(lineTaxable + lineTax);

    subtotal = roundMoney(subtotal + gross);
    lineDiscountSum = roundMoney(lineDiscountSum + lineDiscount);
    rawTaxSum = roundMoney(rawTaxSum + lineTax);

    return {
      name: item.name.trim(),
      description: item.description?.trim() ? item.description.trim() : null,
      quantity,
      unitPrice,
      discountAmount: lineDiscount,
      taxRate: effectiveRate,
      taxableAmount: lineTaxable,
      taxAmount: lineTax,
      totalAmount: lineTotal,
      sortOrder: idx,
    };
  });

  const extraDiscount = roundMoney(
    Math.min(Math.max(0, invoiceDiscountAmount), Math.max(0, subtotal - lineDiscountSum)),
  );
  const discountAmount = roundMoney(lineDiscountSum + extraDiscount);
  const taxableBeforeExtra = roundMoney(subtotal - lineDiscountSum);
  const taxableAmount = roundMoney(Math.max(0, subtotal - discountAmount));

  let taxAmount = 0;
  if (taxType !== 'NONE') {
    if (extraDiscount > 0 && taxableBeforeExtra > 0) {
      const ratio = taxableAmount / taxableBeforeExtra;
      taxAmount = roundMoney(rawTaxSum * ratio);
    } else {
      taxAmount = roundMoney(rawTaxSum);
    }
  }

  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;

  if (taxType === 'CGST_SGST') {
    cgstAmount = roundMoney(taxAmount / 2);
    sgstAmount = roundMoney(taxAmount - cgstAmount);
  } else if (taxType === 'IGST') {
    igstAmount = taxAmount;
  }

  const totalAmount = roundMoney(taxableAmount + taxAmount);

  return {
    items,
    subtotal,
    discountAmount,
    taxableAmount,
    taxType,
    taxAmount,
    cgstAmount,
    sgstAmount,
    igstAmount,
    totalAmount,
  };
}

export function calculateCreditNoteTotals(
  rawItems: Array<{ description: string; quantity: number; unitPrice: number; taxRate?: number }>,
) {
  let subtotal = 0;
  let taxAmount = 0;

  const items = rawItems.map((item) => {
    const quantity = roundMoney(item.quantity);
    const unitPrice = roundMoney(item.unitPrice);
    const lineSub = roundMoney(quantity * unitPrice);
    const taxRate = roundMoney(Math.max(0, item.taxRate ?? 0));
    const lineTax = roundMoney((lineSub * taxRate) / 100);
    const lineTotal = roundMoney(lineSub + lineTax);

    subtotal = roundMoney(subtotal + lineSub);
    taxAmount = roundMoney(taxAmount + lineTax);

    return {
      description: item.description.trim(),
      quantity,
      unitPrice,
      taxRate,
      taxAmount: lineTax,
      totalAmount: lineTotal,
    };
  });

  return {
    items,
    subtotal,
    taxAmount,
    totalAmount: roundMoney(subtotal + taxAmount),
  };
}
