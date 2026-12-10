// Payment records and permitted collection/refund actions; never treats a button click as provider confirmation.
import { currency, badge } from '../../shared/formatting.js';

export function createPaymentsPage(getContext) {
  // Display stored payment records and reuse the common permitted order actions.
  // Collection/refund buttons open confirmation handling in events.js. Rendering
  // a record does not contact PayMongo or confirm a transaction by itself.
  function payments() {
    const { toolbar, table, data, orderActions } = getContext();
    return toolbar('Payment records') + table(['Order', 'Method', 'Total', 'Status', 'Recorded', 'Action'],
      [...data.orders].reverse().map(row => ['#' + row.number, row.payment.method === 'cash' ? 'Cash' : 'QR Ph test', currency(row.total),
        badge(row.payment.status), row.payment.paidAt ? new Date(row.payment.paidAt).toLocaleString('en-PH') : '—', orderActions(row)]), 'No payments or orders have been recorded.');
  }
  return { payments };
}
