// Keep Orders controls mounted during refresh so filters and typing retain focus.
import { esc, labels } from '../app.js';
import { empty, select } from './ui.js';

export function renderOrderResults(orders, { search, status, payment, date }, { branch, ticket, empty }) {
  const dateString = instant => new Date(Date.parse(instant) + 8 * 3600000).toISOString().slice(0, 10);

  const found = orders.filter(order => (!status || order.status === status)
    && (!date || dateString(order.createdAt) === date)
    && (!payment || order.payment.status === payment)
    && ('#' + order.number + ' table ' + order.tableName + ' '
      + branch(order.branch)).toLowerCase().includes(search.toLowerCase())).reverse();

  return found.length
    ? '<div class="ticket-grid">' + found.map(ticket).join('') + '</div>'
    : empty('No orders match these filters. New orders will appear here.');
}

export function createOrders(state, { content, branch, ticket }) {
  function orderResults() {
    const results = document.querySelector('#order-results');
    results.innerHTML = renderOrderResults(
      state.data.orders,
      state.orderFilters,
      { branch, ticket, empty }
    );
  }

  function renderOrders() {
    if (!document.querySelector('#order-results')) {
      content.innerHTML =
        '<div class="filters"><label><span data-copy="Find an order">Find an order</span><input type="search" id="order-search" placeholder="Order number or table" data-copy-placeholder="Order number or table"></label>'
        + select(
          'order-status',
          'Preparation',
          [
            ['', 'Any status'],
            ...Object.entries(labels).filter(([key]) =>
              !['paid', 'failed', 'pending', 'refunded'].includes(key))
          ],
          state.orderFilters.status
        )
        + (state.data.role === 'kitchen'
          ? ''
          : select(
            'order-payment',
            'Payment',
            [
              ['', 'Any payment'],
              ['pending', 'Awaiting payment'],
              ['paid', 'Paid'],
              ['refunded', 'Refunded'],
              ['failed', 'Failed']
            ],
            state.orderFilters.payment
          ))
        + '<label><span data-copy="Order date (PH time)">Order date (PH time)</span><input type="date" id="order-date" value="'
        + esc(state.orderFilters.date)
        + '"></label></div><div id="order-results"></div>';
      document.querySelector('#order-search').value = state.orderFilters.search;
      document.querySelector('#order-search').oninput = e => {
        state.orderFilters.search = e.target.value;
        orderResults();
      };
      document.querySelector('[name="order-status"]').onchange = e => {
        state.orderFilters.status = e.target.value;
        orderResults();
      };
      const paymentFilter = document.querySelector('[name="order-payment"]');
      if (paymentFilter) paymentFilter.onchange = e => {
        state.orderFilters.payment = e.target.value;
        orderResults();
      };
      document.querySelector('#order-date').onchange = e => {
        state.orderFilters.date = e.target.value;
        orderResults();
      };
    }
    orderResults();

  }

  return { render: renderOrders };
}
