// Payment records use the same role-aware actions as order tickets.
import { badge, currency } from '../app.js';
import { table, toolbar } from './ui.js';

export function createPayments(state, { orderActions }) {
  function payments() {
    return toolbar('Payment records') + table(
      ['Order', 'Method', 'Total', 'Status', 'Recorded', 'Action'],
      [...state.data.orders].reverse().map(row => [
        '#' + row.number,
        row.payment.method === 'cash' ? 'Cash' : 'QR Ph test',
        currency(row.total),
        badge(row.payment.status),
        row.payment.paidAt ? new Date(row.payment.paidAt).toLocaleString('en-PH') : '—',
        orderActions(row)
      ]),
      'No payments or orders have been recorded.'
    );
  }

  return { render: payments };
}
