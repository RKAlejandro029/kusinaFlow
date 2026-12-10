// Shared order search/filter panel used by Orders and the Service lookup.
// Filter values stay here; each render reads the latest server snapshot.
export function createOrderLookup(getContext) {
  let orderSearch = '', orderStatus = '', orderPayment = '', orderDate = '';
  // Apply the current text/status/payment/date filters to the latest orders.
  // Dates are evaluated in UTC+8 to match Philippine service days. Pass matches
  // to the shared ticket renderer; filtering never changes stored orders.
  function orderResults() {
    const { data, branch, ticket, empty, select, labels, esc } = getContext();
    const dateString = instant => new Date(Date.parse(instant) + 8 * 3600000).toISOString().slice(0, 10);
    const found = data.orders.filter(order => (!orderStatus || order.status === orderStatus) && (!orderDate || dateString(order.createdAt) === orderDate)
      && (!orderPayment || order.payment.status === orderPayment)
      && ('#' + order.number + ' table ' + order.tableName + ' ' + branch(order.branch)).toLowerCase().includes(orderSearch.toLowerCase())).reverse();
    const results = document.querySelector('#order-results');
    results.innerHTML = found.length ? '<div class="ticket-grid">' + found.map(ticket).join('') + '</div>' : empty('No orders match these filters. New orders will appear here.');
  }
  function orderLookup() {
    const { data, branch, ticket, empty, select, labels, esc } = getContext();
    return '<div class="filters"><label><span data-copy="Find an order">Find an order</span><input type="search" id="order-search" placeholder="Order number or table" data-copy-placeholder="Order number or table"></label>'
      + select('order-status', 'Preparation', [['', 'Any status'], ...Object.entries(labels).filter(([key]) => !['paid', 'failed', 'pending', 'refunded'].includes(key))], orderStatus)
      + (data.role === 'kitchen' ? '' : select('order-payment', 'Payment', [['', 'Any payment'], ['pending', 'Awaiting payment'], ['paid', 'Paid'], ['refunded', 'Refunded'], ['failed', 'Failed']], orderPayment))
      + '<label><span data-copy="Order date (PH time)">Order date (PH time)</span><input type="date" id="order-date" value="' + esc(orderDate) + '"></label></div><div id="order-results"></div>';
  }
  // Attach handlers after lookup markup has been mounted. Keep filter values
  // in this feature closure, then replace only results while staff type so input
  // focus and partially entered searches survive background updates.
  function bindOrderLookup() {
    document.querySelector('#order-search').value = orderSearch;
    document.querySelector('#order-search').oninput = e => { orderSearch = e.target.value; orderResults(); };
    document.querySelector('[name="order-status"]').onchange = e => { orderStatus = e.target.value; orderResults(); };
    const paymentFilter = document.querySelector('[name="order-payment"]');
    if (paymentFilter) paymentFilter.onchange = e => { orderPayment = e.target.value; orderResults(); };
    document.querySelector('#order-date').onchange = e => { orderDate = e.target.value; orderResults(); };
    orderResults();
  }

  return { orderResults, orderLookup, bindOrderLookup };
}
