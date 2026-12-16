// Order ticket markup and role-specific actions. The API validates every transition and payment.
import { esc, time, badge, currency } from '../../shared/formatting.js';

export function createOrdersTicket(getContext) {
  // Decide which controls to display from role, screen, payment, preparation
  // stage and serving ownership. data-task/data-status carry the requested action
  // to events.js; API rules are the final authority if state changes after rendering.
  function orderActions(order) {
    const { orderSteps, data, active, kitchenStation, command, edit } = getContext();
    if (order.canEdit) return '';

    const availableStatuses = (orderSteps[order.status] || []).filter(([next, , roles]) => {
      if (!roles.split(' ').includes(data.role)) return false;
      if (order.kitchenIssue && !order.kitchenIssue.resolvedAt && ['ready', 'served', 'completed'].includes(next)) return false;
      if (active === 'Kitchen' && (['served', 'completed'].includes(next) || (next === 'ready' && kitchenStation))) return false;
      if (next === 'rejected' && data.role === 'service') return order.awaitingServiceApproval;
      if (next === 'rejected' && active === 'Service' && order.awaitingServiceApproval) return true;
      if (next === 'served' && data.role === 'service' && order.servingAssignment === 'claimed') return false;
      if (active === 'Service' && !['served', 'completed'].includes(next)) return false;
      if (['rejected', 'cancelled'].includes(next)) return order.payment.status !== 'paid' && !order.splits.some(share => share.paid);
      return next === 'completed' ? order.payment.status === 'paid' : order.kitchenReleased;
    });
    const extraStatuses = new Set(['cancelled', 'rejected']);
    const statusButtons = includeExtras => availableStatuses.filter(([next]) => extraStatuses.has(next) === includeExtras)
      .map(([next, title]) => command('status', order.id, title, 'data-status="' + next + '"')).join('');
    const approve = data.role !== 'kitchen' && active !== 'Kitchen' && order.awaitingServiceApproval
      ? command('approve-order', order.id, 'Accept and send to kitchen') : '';
    const canPay = data.role !== 'kitchen' && !order.awaitingServiceApproval && order.payment.method === 'cash' && !['paid', 'refunded'].includes(order.payment.status) && !['rejected', 'cancelled'].includes(order.status);
    const pay = canPay ? order.splits.length ? order.splits.filter(share => !share.paid).map(share =>
      command('payment', order.id, 'Cash received · ' + esc(share.name), 'data-share="' + esc(share.id) + '"')).join('') : command('payment', order.id, 'Record cash payment') : '';
    const refund = data.role === 'admin' && active === 'Payments' && order.payment.status === 'paid' && order.status === 'completed'
      ? command('refund', order.id, order.payment.method === 'cash' ? 'Record refund' : 'Simulate refund') : '';
    const claim = (data.role === 'service' || data.role === 'admin') && active !== 'Kitchen' && order.status === 'ready'
      && order.servingAssignment === 'available' ? command('claim-serving', order.id, 'Claim serving task') : '';
    const servingAction = active !== 'Kitchen' && order.status === 'ready'
      ? (data.role === 'admin' ? edit('reassign-serving', order.id, 'Reassign')
        : data.role === 'service' && order.servingAssignment === 'mine'
          ? command('release-serving', order.id, 'Release claim', 'data-serving-version="' + esc(order.servingVersion ?? 0) + '"') : '')
      : '';
    const issue = order.kitchenIssue && !order.kitchenIssue.resolvedAt;
    const issueAction = issue && data.role !== 'kitchen' && active !== 'Kitchen'
      ? edit('resolve-kitchen', order.id, 'Resolve issue')
      : !issue && active === 'Kitchen' ? edit('flag-kitchen', order.id, 'Flag issue') : '';
    const readyAt = order.history.findLast(row => row.status === 'ready')?.at;
    const undo = active === 'Kitchen' && ['kitchen', 'admin'].includes(data.role) && order.status === 'ready' && readyAt
      ? command('undo-ready', order.id, 'Undo Ready', 'data-ready-at="' + esc(readyAt) + '"') : '';
    const extraActions = statusButtons(true) + undo + servingAction;
    return '<div class="actions">' + approve + claim + statusButtons(false) + pay + refund + issueAction
      + (extraActions ? '<details class="ticket-more"><summary><span data-copy="More actions">More actions</span></summary><div class="actions">' + extraActions + '</div></details>' : '') + '</div>';
  }

  // Render a reusable order ticket for Kitchen, Service and administrator views.
  // Use the recorded order items and timestamps, highlight unresolved issues, and
  // append orderActions() controls. No database write occurs during rendering.
  function ticket(order) {
    const { data, branch, active, serviceDay, serviceDate, kitchenStation, stationFor, command, orderActions } = getContext();

    const prep = order.history.findLast(row => row.status === 'preparing');
    const ready = order.history.findLast(row => row.status === 'ready');
    const end = ready && prep && Date.parse(ready.at) >= Date.parse(prep.at) ? Date.parse(ready.at) : Date.now();
    const minutes = prep ? Math.max(0, Math.floor((end - Date.parse(prep.at)) / 60000)) : null;
    const delayed = order.status === 'preparing' && minutes >= data.targetMinutes;
    const waiting = order.status === 'received' && order.kitchenReleased
      ? Math.max(0, Math.floor((Date.now() - Date.parse(order.serviceApprovedAt || order.payment.paidAt || order.createdAt)) / 60000)) : null;
    const servingWait = order.status === 'ready' && ready ? Math.max(0, Math.floor((Date.now() - Date.parse(ready.at)) / 60000)) : null;
    return '<article class="ticket"><div class="order-head"><div><p class="ticket-context">' + esc(branch(order.branch)) + ' · ' + time(order.createdAt) + '</p><h3>Table ' + esc(order.tableName) + ' <small>#' + order.number + '</small></h3></div>' + badge(order.status) + '</div>'
      + (active === 'Service' && !['completed', 'rejected', 'cancelled'].includes(order.status) && serviceDay(order.createdAt) < serviceDay(Date.now()) ? '<p class="carryover">Unfinished from ' + esc(serviceDate.format(new Date(order.createdAt))) + '</p>' : '')
      + (active === 'Service' || minutes === null ? '' : '<p class="' + (delayed ? 'attention' : 'muted') + '">Prep time · ' + minutes + ' min' + (delayed ? ' · delayed' : '') + '</p>')
      + (waiting === null ? '' : '<p class="' + (waiting >= data.targetMinutes ? 'attention' : 'muted') + '">Waiting · ' + waiting + ' min' + (waiting >= data.targetMinutes ? ' · over target' : '') + '</p>')
      + (order.kitchenIssue && !order.kitchenIssue.resolvedAt ? '<p class="attention">Kitchen issue · ' + esc(order.kitchenIssue.reason) + '</p>' : '')
      + (order.customerName ? '<p><strong>' + esc(order.customerName) + '</strong></p>' : '')
      + (order.canEdit ? '<p class="muted">Customer can edit until ' + time(order.editUntil) + '. Waiting before Service review.</p>' : '')
      + (order.orderNote ? '<p class="attention">Whole-order note · ' + esc(order.orderNote) + '</p>' : '')
      + '<ul class="ticket-lines">' + order.items.map((line, index) => {
        if (active === 'Kitchen' && kitchenStation && stationFor(line) !== kitchenStation) return '';
        const itemAction = active === 'Kitchen' && order.status === 'preparing' && prep && order.items.some(item => item.prepStation)
          && !line.readyAt && !(order.kitchenIssue && !order.kitchenIssue.resolvedAt)
          ? command('item-ready', order.id, 'Mark item ready', 'data-line="' + index + '" data-prep-at="' + esc(prep.at) + '" aria-label="Mark ' + esc(line.name) + ' ready"') : '';
        return '<li><strong>' + line.quantity + ' × ' + esc(line.name) + '</strong>'
          + (line.prepStation && active === 'Kitchen' ? '<small>' + esc(line.prepStation) + '</small>' : '')
        + (line.options.length ? '<small>' + esc(line.options.map(option => option.name).join(', ')) + '</small>' : '')
        + (line.notes ? '<small class="attention">Kitchen note · ' + esc(line.notes) + '</small>' : '')
          + (line.readyAt || (line.prepStation && order.status === 'ready') ? '<small>Item ready</small>' : '')
          + itemAction + '</li>';
      }).join('') + '</ul>'
      + (active === 'Kitchen' ? '' : '<p>' + (order.payAfter ? 'Pay after' : 'Payment') + ' · ' + currency(order.total) + ' ' + badge(order.payment.status) + '</p>')
      + (['simulated', 'paymongo_test'].includes(order.payment.method) ? '<p class="muted">QR Ph test order</p>' : '')
      + (order.payAfter && order.status === 'served' && order.payment.status === 'pending' ? '<p class="muted">Record full payment to complete this order.</p>' : '')
      + (servingWait !== null && active !== 'Kitchen' ? '<p class="muted">Ready for ' + (servingWait >= 1440 ? Math.floor(servingWait / 1440) + 'd' : servingWait >= 60 ? Math.floor(servingWait / 60) + 'h ' + servingWait % 60 + 'm' : servingWait + ' min') + ' · '
        + esc(order.servingAssignment === 'mine' ? 'Assigned to you' : order.servingAssignee || (order.servingAssignment === 'claimed' ? 'Claimed by another waiter' : 'Unassigned')) + '</p>' : '')
      + orderActions(order) + '</article>';
  }

  return { orderActions, ticket };
}
