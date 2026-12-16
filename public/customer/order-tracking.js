// Customer order timeline, bill details, split bills and feedback. Server snapshots supply payment and preparation status.
import { esc, currency, badge, labels, time } from '../shared/formatting.js';
import { ui } from '../i18n.js';

export function createOrderTracking(getContext) {
  // Format the immutable order/quote line snapshot, including chosen add-ons
  // and kitchen notes. Escape text before inserting HTML so user-entered notes
  // cannot become markup. Currency receives recorded centavos.
  function linesHTML(order) {

    return '<ul class="order-lines">' + order.items.map(item => '<li><div><strong>' + item.quantity + ' × ' + esc(item.name) + '</strong>'
      + (item.options.length || item.notes ? '<small>' + esc([...item.options.map(row => row.name), item.notes].filter(Boolean).join(' · ')) + '</small>' : '') + '</div><span>' + currency(item.amount) + '</span></li>').join('') + '</ul>'
      + (order.orderNote ? '<p class="order-notice"><strong><span data-copy="Whole-order note">Whole-order note</span></strong><span>' + esc(order.orderNote) + '</span></p>' : '');
  }

  // Render the dining summary and each returned order’s status, timeline and
  // payment controls. API snapshots decide eligibility; buttons dispatch to the
  // customer controller for reorder, bill/split, payment or feedback actions.
  function showOrders() {
    const { data, content, linesHTML, totals } = getContext();

    const visit = data.orders.filter(order => data.visitOrderIds?.includes(order.id) && !['rejected', 'cancelled'].includes(order.status));
    const sums = visit.reduce((totals, order) => {
      totals.total += order.total;
      totals.tax += order.tax || 0;
      totals.service += order.service || 0;
      if (['paid', 'refunded'].includes(order.payment.status)) totals.received += order.total;
      else totals.received += order.splits.filter(share => share.paid).reduce((sum, share) => sum + share.amount, 0);
      if (order.payment.status === 'refunded') totals.refunded += order.total;
      return totals;
    }, { total: 0, tax: 0, service: 0, received: 0, refunded: 0 });
    const summary = visit.length ? '<section class="order-card visit-summary"><h2><span data-copy="Your dining summary">Your dining summary</span></h2><dl class="totals">'
      + [['Order total', sums.total], ['Tax included', sums.tax], ['Service charge included', sums.service], ['Payments received', sums.received],
        ['Refunded', sums.refunded], ['Balance due', Math.max(0, sums.total - sums.received)]].filter(([label, value]) =>
        value || ['Order total', 'Balance due'].includes(label)).map(([label, value]) =>
        '<div><dt>' + ui(label) + '</dt><dd>' + currency(value) + '</dd></div>').join('') + '</dl></section>' : '';
    content.innerHTML = data.orders.length ? summary + '<div class="tracking">' + data.orders.map(order => {
      const paid = ['paid', 'refunded'].includes(order.payment.status);
      const terminal = ['rejected', 'cancelled', 'completed'].includes(order.status);
      const splitRemaining = order.splits.filter(row => !row.paid);
      const waitingForCash = !terminal && order.payment.method === 'cash' && order.payment.status === 'pending';
      const billRequested = data.billRequests?.includes(order.id);
      const due = order.splits.length ? splitRemaining.reduce((sum, row) => sum + row.amount, 0) : order.total;
      const nextStep = { received: order.payment.status === 'paid' ? 'The kitchen has your paid order and will accept it shortly.'
        : 'Service accepted your order and sent it to the kitchen.',
        confirmed: 'The kitchen accepted your order.', preparing: 'The kitchen is preparing your food.',
        ready: 'Your food is ready. Service staff will bring it to your table.',
        served: 'Service marked your order as served.' }[order.status];
      return '<article class="order-card"><div class="order-head"><div><p class="overline">TABLE ' + esc(order.tableName) + '</p><h2>Order #' + order.number + '</h2></div>'
        + (order.awaitingServiceApproval ? '<span class="status pending"><span data-copy="Waiting for Service">Waiting for Service</span></span>'
          : waitingForCash && !order.payAfter ? '<span class="status pending"><span data-copy="Awaiting payment">Awaiting payment</span></span>' : badge(order.status)) + '</div>'
        + (order.customerName ? '<p><strong>' + esc(order.customerName) + '</strong></p>' : '')
        + (order.awaitingServiceApproval ? '<p class="order-notice">Service is reviewing your order. Once accepted, it goes to the kitchen.</p>' : '')
        + (waitingForCash && !order.payAfter ? '<div class="order-notice"><strong>Cash balance due: ' + currency(due) + '</strong><span>'
          + (billRequested ? 'Service has your bill request. ' : 'Pay Service at your table. ') + 'Kitchen starts after your full payment is recorded.</span></div>'
          : (order.kitchenReleased && nextStep ? '<p class="order-notice">' + nextStep + '</p>' : '')
            + '<ol class="timeline">' + order.history.map(row => '<li>' + ui(labels[row.status]) + ' <time>' + time(row.at) + '</time>' + (row.reason ? '<small>' + esc(row.reason) + '</small>' : '') + '</li>').join('') + '</ol>')
        + (order.payment.method === 'simulated' && !paid && !terminal ? '<p class="order-notice">Complete the QR Ph test payment to send this order to Kitchen. No money is collected.</p>' : '')
        + linesHTML(order) + totals(order) + '<p class="payment">Payment · ' + (order.payment.method === 'cash' ? 'Cash' : 'QR Ph test') + ' '
        + (order.payment.method === 'simulated' && order.payment.status === 'paid' ? '<span class="status paid">Paid in full · Test</span>' : badge(order.payment.status)) + '</p>'
        + (order.splits.length ? '<ul class="split-list">' + order.splits.map(row => '<li><span>' + esc(row.name) + '</span><strong>' + currency(row.amount) + '</strong>' + badge(row.paid ? 'paid' : 'pending') + '</li>').join('') + '</ul><p>Remaining · ' + currency(splitRemaining.reduce((sum, row) => sum + row.amount, 0)) + '</p>' : '')
        + '<div class="actions"><button class="button light" data-reorder="' + order.id + '"><span data-copy="Reorder">Reorder</span></button>'
        + (order.canEdit ? '<button class="button" data-edit-order="' + esc(order.id) + '">Edit order</button>' : '')
        + (waitingForCash && !order.canEdit && !order.awaitingServiceApproval ? '<button class="button light" data-bill-details="' + order.id + '"><span data-copy="View bill">View bill</span></button>' + (billRequested ? '<span class="bill-requested"><span data-copy="Bill requested">Bill requested</span></span>' : '<button class="button" data-bill="' + order.id + '"><span data-copy="Request bill out">Request bill out</span></button>') : '')
        + (order.payment.status === 'paid' ? '<button class="button light" data-payment-details="' + order.id + '"><span data-copy="View payment">View payment</span></button>' : '')
        + (['served', 'completed'].includes(order.status) ? (order.feedbackSubmitted ? '<span class="muted"><span data-copy="Feedback submitted">Feedback submitted</span></span>'
          : '<button class="button light" data-order-feedback="' + order.id + '"><span data-copy="Leave feedback">Leave feedback</span></button>') : '')
        + (!terminal && !paid && order.payment.method !== 'paymongo_test' && order.payment.status === 'pending' && !order.splits.some(row => row.paid) ? '<button class="button light" data-split="' + order.id + '"><span data-copy="Split bill">Split bill</span></button>' : '')
        + (order.payment.method === 'paymongo_test' ? '<p class="muted">PayMongo sandbox · Test order</p>' : '')
        + (!terminal && !paid && order.payment.method === 'paymongo_test' ? '<button class="button" data-provider-pay="' + esc(order.id) + '">Open PayMongo test payment</button>' : '')
        + (!terminal && !paid && order.payment.method === 'simulated' ? (!order.splits.length ? '<button class="button" data-pay="' + order.id + '">Open QR Ph test payment</button>'
          : splitRemaining.map(row => '<button class="button light" data-pay="' + order.id + '" data-share="' + row.id + '">Simulate for ' + esc(row.name) + '</button>').join('')) : '') + '</div></article>';
    }).join('') + '</div>' : '<p class="empty">' + (data.visitEnded ? 'Your orders have been cleared.' : 'No orders yet. Browse the menu to start an order.') + '</p>';
  }

  // Open the recorded bill or payment acknowledgement. Distinguish outstanding
  // balance, split shares and sandbox payment wording; this display is not a new
  // payment request and does not alter the order’s stored total.
  function billDetails(order, paid) {
    const { modal, data, linesHTML, totals, icon, manilaClock } = getContext();

    const balance = order.splits.length ? order.splits.filter(share => !share.paid).reduce((sum, share) => sum + share.amount, 0) : order.total;
    if (paid && ['simulated', 'paymongo_test'].includes(order.payment.method)) {
      modal('QR Ph test payment', '<p class="order-notice"><strong>' + currency(order.total) + ' paid in full · Test</strong>'
        + '<span>This was a simulated payment. No money was transferred.</span></p><p>Order #' + order.number + ' · Table ' + esc(data.table) + '</p>'
        + linesHTML(order) + totals(order));
      return;
    }
    modal(paid ? 'Payment successful' : 'Pay bill', (paid ? '<section class="payment-acknowledgment"><h3>Payment acknowledgement</h3><div class="payment-confirmation"><span class="entry-icon">' + icon('check') + '</span><strong>' + currency(order.total) + ' paid</strong></div>' : '')
      + '<p class="muted">' + esc(data.name) + ' · Table ' + esc(data.table) + ' · Order #' + order.number + '</p>' + linesHTML(order) + totals(order)
      + (paid ? '<p>Paid ' + esc(manilaClock.format(new Date(order.payment.paidAt))) + ' (Philippine time). Ask staff for an official receipt.</p></section>'
          + '<div class="actions"><button class="button light" data-guest="print-payment">Print payment acknowledgement</button></div>'
        : '<div class="order-notice"><strong>' + currency(balance) + ' due</strong><span>Pay a staff member at your table.</span></div>'
          + (data.billRequests?.includes(order.id) ? '<p class="bill-requested"><span data-copy="Bill requested">Bill requested</span></p>' : '<button class="button" data-bill="' + order.id + '"><span data-copy="Request bill out">Request bill out</span></button>')));
  }

  // Build the feedback form for the selected order. The controller submits
  // ratings/text to the API, which checks visit ownership and prevents duplicates.
  // The rendered form alone is not authorization to rate another guest’s order.
  function feedbackDialog(order) {
    const { modal, feedbackCategories } = getContext();

    const scores = [1, 2, 3, 4, 5];
    modal('Rate your visit', '<form id="order-feedback" data-id="' + esc(order.id) + '"><fieldset><legend>Overall rating</legend><div class="actions">'
      + scores.map(score => '<label class="check"><input type="radio" name="rating" value="' + score + '" required>' + score + '</label>').join('')
      + '</div></fieldset><details><summary>Rate specific areas (optional)</summary>'
      + Object.entries(feedbackCategories).map(([key, label]) => '<label>' + label + '<select name="' + key + '"><option value="">Skip</option>'
        + scores.map(score => '<option>' + score + '</option>').join('') + '</select></label>').join('')
      + '</details><label>Comment (optional)<textarea name="comment" rows="3" maxlength="500"></textarea></label>'
      + '<button class="button">Send feedback</button><p class="feedback" role="status"></p></form>');
  }

  // Collect equal-share diners or custom share amounts for an unpaid bill.
  // The controller submits the form; server splitOrder() validates allocation
  // against the recorded total and payment state before storing any shares.
  function splitDialog(order) {
    const { modal, dialog } = getContext();

    modal('Split order #' + order.number, '<form id="split" data-id="' + order.id + '"><label>Diner names (one per line)<textarea name="diners" required rows="3">Diner 1\nDiner 2</textarea></label><label>Split method<select name="mode"><option value="equal">Equal amounts</option><option value="items">Assign items</option></select></label><section id="assignments"></section><button class="button">Save bill split</button><p class="feedback" role="status"></p></form>');
    const form = dialog.querySelector('#split');
    const names = () => form.elements.diners.value.split('\n').map(name => name.trim()).filter(Boolean);
    function assignments() {
      const section = form.querySelector('#assignments');
      section.innerHTML = form.elements.mode.value === 'items' ? order.items.map(item => '<label>' + item.quantity + ' × ' + esc(item.name)
        + '<select name="assignment" required><option value="">Choose a diner</option>' + names().map((name, index) => '<option value="' + index + '">' + esc(name) + '</option>').join('') + '</select></label>').join('') : '';
    }
    form.elements.mode.addEventListener('change', assignments);
    form.elements.diners.addEventListener('input', assignments);
  }

  return { linesHTML, showOrders, billDetails, feedbackDialog, splitDialog };
}
