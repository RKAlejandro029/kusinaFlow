// Service floor screen: groups today’s tasks and exposes the optional order lookup.
import { esc, time } from '../../shared/formatting.js';

export function createServiceIndex(getContext) {
  // Build the floor and actionable task queue from current open orders. Group
  // ready food, guest help, bills, approvals, cash collection and kitchen issues
  // so crew do not need separate navigation. Carry unfinished older orders forward
  // explicitly; do not hide a real pending task just because midnight passed.
  function service() {
    const { openOrders, data, serviceDay, ticket, assistanceLabel, serviceDate, assistanceActions, serviceTableMap, serviceOrderLookupOpen, orderLookup } = getContext();

    const current = openOrders(data.orders).sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    const issues = current.filter(order => order.kitchenIssue && !order.kitchenIssue.resolvedAt);
    const ready = current.filter(order => order.status === 'ready' && !issues.includes(order));
    const served = current.filter(order => order.status === 'served' && !issues.includes(order));
    const approval = current.filter(order => order.awaitingServiceApproval);
    const awaiting = current.filter(order => order.payment.method === 'cash' && order.payment.status === 'pending'
      && !order.canEdit && !issues.includes(order) && !order.awaitingServiceApproval && !['ready', 'served'].includes(order.status));
    const partial = current.filter(order => order.status === 'preparing' && order.kitchenReleased && order.items.some(line => line.readyAt) && !issues.includes(order));
    const assistance = data.assistance.filter(row => row.kind !== 'bill');
    const bills = data.assistance.filter(row => row.kind === 'bill' && current.some(order => order.id === row.orderId && order.payment.status === 'pending'));
    const earlier = current.filter(order => serviceDay(order.createdAt) < serviceDay(Date.now())).length;
    const section = (title, count, body, kind = '') => count ? '<section class="service-task-section" data-kind="' + kind + '"><div class="service-section-title"><h3>' + title + '</h3><span>' + count + '</span></div>' + body + '</section>' : '';
    const tickets = orders => '<div class="service-ticket-list">' + orders.map(ticket).join('') + '</div>';
    const request = entry => '<article class="service-request-row"><div><strong>Table ' + esc(entry.tableName) + '</strong><p>' + (entry.kind === 'bill' ? 'Checkout requested' : esc(assistanceLabel(entry.kind)))
      + '</p><small>' + (serviceDay(entry.createdAt) < serviceDay(Date.now()) ? esc(serviceDate.format(new Date(entry.createdAt))) + ' · ' : '') + time(entry.createdAt) + '</small></div><div>'
      + (entry.kind === 'bill' ? '<button class="button light small" data-service-table="' + esc(entry.table) + '">View bill</button>' : assistanceActions(entry)) + '</div></article>';
    // Build the crew’s to-do list in a useful order: deliver ready food, help
    // guests, handle bills, review pay-after orders, collect cash and resolve
    // kitchen problems. Empty task groups are left out to reduce clutter.
    const tasks = section('Ready to serve', ready.length, tickets(ready), 'ready')
      + section('Guests need help', assistance.length, assistance.map(request).join(''), 'help')
      + section('Checkout requests', bills.length, bills.map(request).join(''), 'bill')
      + section('Review pay-after orders', approval.length, tickets(approval))
      + section('Collect cash', awaiting.length, tickets(awaiting))
      + section('Kitchen needs attention', issues.length, tickets(issues))
      + section('Some dishes are ready', partial.length, tickets(partial));
    return '<div class="service-shift"><div><h2>Today’s service</h2><p>' + esc(new Intl.DateTimeFormat('en-PH', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'Asia/Manila' }).format(Date.now())) + ' · Philippine time</p></div>'
      + (earlier ? '<span class="carryover">' + earlier + ' unfinished order' + (earlier === 1 ? '' : 's') + ' from earlier days</span>' : '') + '</div>'
      + '<div class="service-layout"><section class="service-floor" aria-label="Restaurant tables">' + serviceTableMap() + '</section>'
      + '<section class="service-tasks" aria-label="Service tasks"><div class="service-queue-heading"><h2>Needs action</h2><span>Oldest first in each group</span></div>'
      + (tasks || '<div class="service-clear"><h3>' + (served.length ? 'No new requests' : 'You’re caught up') + '</h3><p>' + (served.length ? 'Served orders awaiting completion are listed below.' : 'New requests and ready orders will appear here.') + '</p></div>') + '</section></div>'
      + section('Served · Finish these orders', served.length, tickets(served), 'served')
      + (data.role === 'service' ? '<details class="service-order-lookup"' + (serviceOrderLookupOpen ? ' open' : '') + '><summary>Find an order</summary><p class="muted">Search current and past orders by table, status, or date.</p>' + orderLookup() + '</details>' : '');
  }

  return { service };
}
