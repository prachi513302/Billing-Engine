import { NotFoundError } from '../../../utils/app-error';
import {
  formatCurrency,
  formatDisplayDate,
  formatStatusLabel,
} from '../../reports/utils/reportCalculations';
import { generateReportExport } from '../../reports/utils/reportExport';
import type { ExportPayload } from '../../reports/report.types';
import type {
  PaymentRepository,
  PlanFilterOptionDto,
  TransactionDetailsDto,
  TransactionListResponseDto,
  TransactionStatsDto,
} from '../repositories/payment.repository';
import type {
  TransactionExportQuery,
  TransactionListQuery,
} from '../validators/payment.validator';

export function createPaymentService(repository: PaymentRepository) {
  async function listPlanOptions(): Promise<PlanFilterOptionDto[]> {
    return repository.listPlanOptions();
  }

  async function getStats(query: Partial<TransactionListQuery>): Promise<TransactionStatsDto> {
    return repository.getStats(query);
  }

  async function listTransactions(
    query: TransactionListQuery,
  ): Promise<TransactionListResponseDto> {
    return repository.listTransactions(query, false);
  }

  async function getTransactionDetails(id: string): Promise<TransactionDetailsDto> {
    const transaction = await repository.getTransactionById(id);
    if (!transaction) {
      throw new NotFoundError('Transaction not found.', 'TRANSACTION_NOT_FOUND');
    }
    return transaction;
  }

  async function exportTransactions(query: TransactionExportQuery) {
    const [stats, list] = await Promise.all([
      repository.getStats(query),
      repository.listTransactions(query, true),
    ]);

    const filterParts: string[] = [];
    if (query.status && query.status !== 'ALL') filterParts.push(`Status: ${formatStatusLabel(query.status)}`);
    if (query.paymentMethod && query.paymentMethod !== 'ALL') filterParts.push(`Method: ${query.paymentMethod}`);
    if (query.plan && query.plan !== 'ALL') filterParts.push(`Plan: ${query.plan}`);
    if (query.search?.trim()) filterParts.push(`Search: "${query.search.trim()}"`);

    const dateRangeLabel =
      query.startDate && query.endDate
        ? `${query.startDate} to ${query.endDate}`
        : query.startDate
          ? `From ${query.startDate}`
          : query.endDate
            ? `Up to ${query.endDate}`
            : 'All Time';

    const payload: ExportPayload = {
      title: 'All Subscription Transactions',
      filenameBase: 'billsphere-subscription-transactions',
      generatedAt: new Date().toISOString(),
      dateRangeLabel,
      filterSummary: filterParts.length > 0 ? filterParts.join(' | ') : 'All business subscription payments',
      summary: [
        { label: 'Total Transactions', value: String(stats.totalTransactions) },
        { label: 'Successful', value: String(stats.successfulTransactions) },
        { label: 'Pending / Failed', value: `${stats.pendingTransactions} / ${stats.failedTransactions}` },
        { label: 'Net Collected Revenue', value: formatCurrency(stats.totalAmountCollected, stats.currency) },
      ],
      columns: [
        { key: 'transactionId', header: 'Transaction ID', width: 22 },
        { key: 'businessName', header: 'Business Name', width: 22 },
        { key: 'businessEmail', header: 'Business Email', width: 24 },
        { key: 'planName', header: 'Subscription Plan', width: 18 },
        { key: 'amount', header: 'Amount', width: 15, align: 'right' },
        { key: 'refundedAmount', header: 'Refunded', width: 14, align: 'right' },
        { key: 'netAmount', header: 'Net Amount', width: 15, align: 'right' },
        { key: 'paymentMethod', header: 'Payment Method', width: 16 },
        { key: 'transactionDate', header: 'Transaction Date', width: 15 },
        { key: 'status', header: 'Status', width: 13 },
      ],
      rows: list.transactions.map((t) => ({
        transactionId: t.transactionId,
        businessName: t.businessName,
        businessEmail: t.businessEmail,
        planName: t.planName,
        amount: formatCurrency(t.amount, t.currency),
        refundedAmount: formatCurrency(t.refundedAmount, t.currency),
        netAmount: formatCurrency(t.netAmount, t.currency),
        paymentMethod: t.paymentMethod,
        transactionDate: formatDisplayDate(t.transactionDate),
        status: formatStatusLabel(t.status),
      })),
    };

    return generateReportExport(query.format, payload);
  }

  return {
    listPlanOptions,
    getStats,
    listTransactions,
    getTransactionDetails,
    exportTransactions,
  };
}

export type PaymentService = ReturnType<typeof createPaymentService>;
