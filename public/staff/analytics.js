// Staff report controls and chart lifecycle; sales.js owns the report calculations.
import { badge, currency, esc, root, time } from '../app.js';
import { buildSalesReport, drawSalesTrend, salesDashboard, sampleSales } from '../sales.js';
import { table } from './ui.js';

export function createAnalytics(state, { content, reportBranch, showModal }) {
  const isAdmin = state.data.role === 'admin';
  let salesSample;
  let salesObserver;

  document.addEventListener('kusinaflow:theme', () => {
    const canvas = document.querySelector('#sales-trend');
    if (canvas) {
      const source = state.salesSelection.sample ? salesSample : state.data;
      drawSalesTrend(canvas, [...buildSalesReport(source.orders, state.salesSelection).daily.values()]);
    }
  });

  function renderSales(restoreId) {
    salesObserver?.disconnect();
    const source = state.salesSelection.sample ? salesSample : state.data;
    content.innerHTML = salesDashboard(source, state.salesSelection, { esc, currency, table });
    if (isAdmin) {
      const selectBranch = content.querySelector('#sales-branch')?.closest('label');
      reportBranch.replaceChildren(...(selectBranch ? [selectBranch] : []));
    }
    const canvas = content.querySelector('#sales-trend');
    if (canvas) {
      const points = [...buildSalesReport(source.orders, state.salesSelection).daily.values()];
      drawSalesTrend(canvas, points);
      if ('ResizeObserver' in window) {
        salesObserver = new ResizeObserver(() => drawSalesTrend(canvas, points));
        salesObserver.observe(canvas);
      }
    }
    if (restoreId) root.querySelector('#' + restoreId)?.focus();
  }

  function disconnect() {
    salesObserver?.disconnect();
  }

  function toggleSample() {
    const sample = !state.salesSelection.sample;
    const now = Date.now();
    if (sample) salesSample = sampleSales(now);
    Object.assign(
      state.salesSelection,
      {
        sample,
        now: sample ? now : undefined,
        days: 7,
        branch: '',
        search: '',
        status: '',
        paymentScope: 'business'
      }
    );
    renderSales('sales-mode');
  }

  function changeDays(days) {
    state.salesSelection.days = Number(days);
    renderSales();
    content.querySelector('[data-sales-days="' + state.salesSelection.days + '"]').focus();
  }

  function showTransaction(id) {
    const source = state.salesSelection.sample ? salesSample : state.data;
    const order = source.orders.find(row => row.id === id);
    if (!order) return;
    const payment = order.payment;
    const location = source.branches.find(row => row.id === order.branch)?.name || order.branch;
    showModal(
      (state.salesSelection.sample ? 'Sample transaction #' : 'Transaction #') + order.number,
      '<p>Table ' + esc(order.tableName) + ' · ' + esc(location) + '</p>'
      + '<p>Order total: <strong>' + currency(order.total) + '</strong></p>'
      + '<p>Payment: ' + (payment.method === 'cash' ? 'Cash' : 'QR Ph test') + ' '
      + badge(payment.status) + '</p>'
      + '<p>Fulfillment: ' + badge(order.status) + '</p><ul class="ticket-lines">'
      + order.items.map(line =>
        '<li><strong>' + line.quantity + ' × ' + esc(line.name) + '</strong> · '
        + currency(line.amount) + '</li>').join('') + '</ul>'
      + (order.splits.length
        ? '<h3>Bill shares</h3><ul class="ticket-lines">' + order.splits.map(share =>
          '<li>' + esc(share.name) + ' · ' + currency(share.amount) + ' · '
          + (share.paid ? time(share.paidAt || payment.paidAt) : 'Pending') + '</li>').join('') + '</ul>'
        : payment.paidAt ? '<p>Collected: ' + time(payment.paidAt) + '</p>' : '')
      + (payment.refundedAt
        ? '<p>Refunded: ' + currency(order.total) + ' · ' + time(payment.refundedAt)
        + '</p><p>' + esc(payment.refundReason) + '</p>'
        : '')
    );
  }

  function exportCSV() {
    const csv = rows => rows.map(row => row.map(value =>
      '"' + String(value).replaceAll('"', '""') + '"').join(',')).join('\r\n');

    const rows = [
      ['Order', 'Philippine date', 'Timestamp (UTC)', 'Type', 'Method', 'Amount (PHP)'],
      ...state.data.analytics.activity.filter(row =>
        (row.method === 'simulated') === (state.salesSelection.paymentScope === 'test')).map(row =>
          [
            row.number,
            row.date,
            row.timestamp,
            row.type,
            row.method === 'simulated' ? 'QR Ph test' : row.method,
            ((row.type === 'refund' ? -row.amount : row.amount) / 100).toFixed(2)
          ])
    ];
    const url = URL.createObjectURL(new Blob([csv(rows)], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = state.salesSelection.paymentScope === 'test'
      ? 'kusinaflow-test-payments.csv'
      : 'kusinaflow-sales.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return { renderSales, disconnect, toggleSample, changeDays, showTransaction, exportCSV };
}
