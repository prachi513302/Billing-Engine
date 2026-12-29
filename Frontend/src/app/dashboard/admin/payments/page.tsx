import { redirect } from 'next/navigation';

export default function AdminPaymentsIndexPage() {
  redirect('/dashboard/admin/payments/transactions');
}
