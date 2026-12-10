// Table status map: combines occupancy, unpaid bills, service requests and ready food into one visual state.
import { esc, currency } from '../../shared/formatting.js';

export function createServiceTableMap(getContext) {
  function serviceTableMap() {
    const { data, openOrders, balanceDue, empty } = getContext();

    // Count tables needing help, food delivery or checkout, plus empty tables.
    // These totals help crew see the workload before opening any individual table.
    const tableCount = predicate => data.tables.filter(predicate).length;
    const helpCount = tableCount(row => data.assistance.some(request => request.table === row.code && request.kind !== 'bill'));
    const billCount = tableCount(row => data.assistance.some(request => request.table === row.code && request.kind === 'bill'));
    const readyCount = tableCount(row => openOrders(data.orders.filter(order => order.table === row.code)).some(order => !(order.kitchenIssue && !order.kitchenIssue.resolvedAt)
      && (order.status === 'ready' || (order.status === 'preparing' && order.kitchenReleased && order.items.some(item => item.readyAt)))));
    const freeCount = tableCount(row => row.active && !data.sessions.some(session => session.table === row.code) && !openOrders(data.orders.filter(order => order.table === row.code)).length);
    return '<div class="floor-header"><div><h2>Tables</h2><p class="table-map-intro">Select a table to see its orders and requests.</p></div><span class="floor-count">' + data.tables.length + ' tables</span></div>'
      + '<div class="floor-summary" aria-label="Floor overview">' + [[helpCount, 'Need service'], [readyCount, 'Ready to serve'], [billCount, 'Checkout requests'], [freeCount, 'Empty tables']].map(([count, label]) => '<div><strong>' + count + '</strong><span>' + label + '</span></div>').join('') + '</div>'
      + '<div class="table-map-legend" aria-label="Table status colors"><span data-state="help">Needs service</span><span data-state="ready">Ready to serve</span><span data-state="bill">Checkout requested</span><span data-state="open">Occupied</span><span data-state="free">Empty</span></div>'
      + (data.tables.length ? data.branches.map(location => {
      const tiles = data.tables.filter(row => row.branch === location.id).map(row => {
        // Gather the things happening at this one table: guest requests, an active
        // visit, unfinished orders and cash still due. These determine its notices.
        const requests = data.assistance.filter(entry => entry.table === row.code);
        const active = data.sessions.some(session => session.table === row.code);
        const orders = openOrders(data.orders.filter(order => order.table === row.code));
        const cashDue = orders.filter(order => order.payment.status === 'pending' && order.payment.method === 'cash').reduce((sum, order) => sum + balanceDue(order), 0);
        const help = requests.some(entry => entry.kind !== 'bill');
        const bill = requests.some(entry => entry.kind === 'bill');
        // Food is ready if the full order or some dishes can be delivered. Do not
        // label it ready while Kitchen has an unresolved problem with that order.
        const ready = orders.some(order => !(order.kitchenIssue && !order.kitchenIssue.resolvedAt)
          && (order.status === 'ready' || (order.status === 'preparing' && order.kitchenReleased && order.items.some(item => item.readyAt))));
        // Choose one dominant color in priority order: disabled, assistance, food ready,
        // checkout, occupied, empty. Keep all attention notices visible, so a table with
        // both ready food and a service request does not lose either task.
        const state = !row.active ? 'disabled' : help ? 'help' : ready ? 'ready' : bill ? 'bill' : active || orders.length ? 'open' : 'free';
        const notices = [help && 'Needs service', ready && 'Ready to serve', bill && 'Checkout requested'].filter(Boolean);
        if (!notices.length) notices.push({ disabled: 'Disabled', open: 'Occupied', free: 'Empty' }[state]);
        return '<button class="table-tile" data-service-table="' + esc(row.code) + '" data-state="' + state + '"><span class="table-shape"><span class="table-prefix">Table</span><strong>' + esc(row.name)
          + '</strong></span><span class="table-tile-notices">' + notices.map(label => '<span>' + label + '</span>').join('')
          + '</span>' + (cashDue ? '<small>' + currency(cashDue) + ' due</small>' : '') + '</button>';
      });
      return tiles.length ? '<section class="table-map-branch"><h3>' + esc(location.name) + '</h3><div class="table-map-grid">' + tiles.join('') + '</div></section>' : '';
    }).join('') : empty('No tables are configured.'));
  }

  return { serviceTableMap };
}
