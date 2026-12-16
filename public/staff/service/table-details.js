// Table detail dialog: current requests, active orders, QR access and clearing the visit.
import { esc, time } from '../../shared/formatting.js';

export function createServiceTableDetails(getContext) {
  // Open the selected table’s current requests and active orders. Keep its code
  // on dialog.dataset.serviceTable so refresh.js can update this operational
  // dialog without replacing unrelated edit forms. Clearing a table still requires
  // the dedicated confirmation and the server’s visit/order/payment checks.
  function showServiceTable(code) {
    const { data, openOrders, showModal, branch, assistanceLabel, command, assistanceActions, empty, ticket, dialog } = getContext();

    const row = data.tables.find(table => table.code === code);
    if (!row) return;
    const sessions = data.sessions.filter(session => session.table === code);
    const orders = openOrders(data.orders.filter(order => order.table === code));
    const requests = data.assistance.filter(entry => entry.table === code);
    showModal('Table ' + row.name, '<p class="muted">' + esc(branch(row.branch)) + ' · ' + (sessions.length ? 'Open' : row.active ? 'Free' : 'Disabled') + '</p>'
      + (sessions.length && row.active ? '<section class="service-table-reset" aria-label="Clear table"><div><h3>Guests have left?</h3><p>Clear this table to make it available for the next guests.</p></div><button class="button" data-edit="table-ready" data-id="' + esc(row.code) + '">Clear table</button></section>' : '')
      + '<section class="service-table-detail"><h3>Requests</h3>' + (requests.length ? requests.map(entry => '<div class="floor-request"><strong>' + (entry.kind === 'bill' ? 'Checkout requested' : esc(assistanceLabel(entry.kind))) + '</strong><span class="muted">Requested ' + time(entry.createdAt) + '</span>'
        + (entry.kind === 'bill' ? command('assist', entry.id, 'Dismiss request') : assistanceActions(entry)) + '</div>').join('') : empty('No active requests.')) + '</section>'
      + '<section class="service-table-detail"><h3>Current orders</h3>' + (orders.length ? orders.map(ticket).join('') : empty('No open orders for this table.')) + '</section>'
      + (data.role === 'admin' && row.active ? '<button class="button" data-edit="table-order" data-id="' + esc(row.code) + '">Add Pay later order</button>' : '')
      + '<div class="service-table-qr"><button class="button light small" data-qr="' + esc(row.code) + '">Show table QR</button></div>');
    dialog.dataset.serviceTable = row.code;
  }

  return { showServiceTable };
}
