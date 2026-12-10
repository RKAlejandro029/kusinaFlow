// Service queues, assistance, table details, serving assignments, and visit completion.
import { currency, esc, time } from '../app.js';
import { command, edit, empty, select, table, toolbar } from './ui.js';

const assistanceLabel = kind => ({
  waiter: 'Call waiter',
  water: 'Drinking water',
  utensils: 'Extra utensils',
  napkins: 'Napkins',
  table: 'Table assistance'
})[kind] || 'Call waiter';

export function createService(state, { branch, ticket, orderActions, dialog, showModal, form }) {
  const balanceDue = order => order.splits.length
    ? order.splits.filter(share => !share.paid).reduce((sum, share) => sum + share.amount, 0)
    : order.total;

  const openOrders = orders => orders.filter(order =>
    !['completed', 'rejected', 'cancelled'].includes(order.status));

  function assistanceActions(entry) {
    if (entry.assignment === 'claimed'
      && state.data.role !== 'admin') return '<span class="muted">Claimed by another staff member</span>';
    return '<div class="actions">' + (entry.assignment === 'available'
      ? command('claim-assistance', entry.id, 'Claim request')
      : '')
      + command('assist', entry.id, 'Resolve request') + '</div>';
  }

  function serviceTableMap() {
    return toolbar('Table map') + (state.data.tables.length
      ? state.data.branches.map(location => {
        const tiles = state.data.tables.filter(row => row.branch === location.id).map(row => {
          const requests = state.data.assistance.filter(entry => entry.table === row.code);
          const active = state.data.sessions.some(session => session.table === row.code);
          const orders = openOrders(state.data.orders.filter(order => order.table === row.code));
          const cashDue = orders.filter(order => order.payment.status === 'pending'
            && order.payment.method === 'cash').reduce((sum, order) => sum + balanceDue(order), 0);
          const tableState = !row.active
            ? 'disabled'
            : requests.some(entry => entry.kind !== 'bill')
              ? 'help'
              : requests.length ? 'bill' : active ? 'open' : 'free';
          const label = {
            disabled: 'Disabled',
            help: 'Needs help',
            bill: 'Bill requested',
            open: 'Open',
            free: 'Free'
          }[tableState];

          return '<button class="table-tile" data-service-table="' + esc(row.code)
            + '" data-state="' + tableState + '"><strong>Table ' + esc(row.name)
            + '</strong><span>' + label + '</span>' + (cashDue ? '<small>' + currency(cashDue)
              + ' due</small>' : '') + '</button>';
        });

        return tiles.length
          ? '<section class="table-map-branch"><h3>' + esc(location.name)
          + '</h3><div class="table-map-grid">' + tiles.join('') + '</div></section>'
          : '';
      }).join('')
      : empty('No tables are configured.'));
  }

  function showServiceTable(code) {
    const row = state.data.tables.find(table => table.code === code);
    if (!row) return;
    const sessions = state.data.sessions.filter(session => session.table === code);
    const orders = openOrders(state.data.orders.filter(order => order.table === code));
    showModal(
      'Table ' + row.name,
      '<p class="muted">' + esc(branch(row.branch)) + ' · '
      + (sessions.length ? 'Open' : row.active ? 'Free' : 'Disabled') + '</p>'
      + '<section class="service-table-detail"><h3>Table code</h3><code>' + esc(row.code)
      + '</code><button class="button light" data-qr="' + esc(row.code) + '">Show table QR</button></section>'
      + '<section class="service-table-detail"><h3>Current orders</h3>' + (orders.length
        ? orders.map(ticket).join('')
        : empty('No open orders for this table.')) + '</section>'
      + '<div class="actions">' + state.data.assistance.filter(entry => entry.table === code
        && entry.kind !== 'bill').map(entry => assistanceActions(entry)).join('')
      + (sessions.length && row.active
        ? edit('table-ready', row.code, 'Table ready')
        : '') + '</div>'
    );
    dialog.dataset.serviceTable = row.code;
  }

  function service() {
    const ready = state.data.orders.filter(order => ['ready', 'served'].includes(order.status));
    const partiallyReady = state.data.orders.filter(order => order.status === 'preparing'
      && order.kitchenReleased && order.items.some(line => line.readyAt)
      && !(order.kitchenIssue && !order.kitchenIssue.resolvedAt));
    const partialTickets = partiallyReady.map(order =>
      '<article class="ticket"><h3>Table ' + esc(order.tableName) + ' <small>#' + order.number
      + '</small></h3>'
      + '<ul class="ticket-lines">' + order.items.filter(line => line.readyAt).map(line =>
        '<li>' + line.quantity + ' × ' + esc(line.name) + '</li>').join('') + '</ul></article>').join('');
    const issues = state.data.orders.filter(order => order.kitchenIssue && !order.kitchenIssue.resolvedAt
      && !['ready', 'served'].includes(order.status));
    const needsApproval = state.data.orders.filter(order => order.awaitingServiceApproval);
    const awaiting = state.data.orders.filter(order => order.payment.method === 'cash'
      && order.payment.status === 'pending'
      && !issues.includes(order)
      && !order.awaitingServiceApproval
      && !['ready', 'served', 'rejected', 'cancelled'].includes(order.status));
    const requests = state.data.assistance.filter(row => row.kind === 'bill').flatMap(row => {
      const order = state.data.orders.find(candidate => candidate.id === row.orderId);
      if (!order || order.payment.status !== 'pending') return [];
      const due = balanceDue(order);

      return [
        [
          esc(row.tableName),
          '#' + order.number,
          currency(due),
          time(row.createdAt),
          orderActions(order)
          + command('assist', row.id, 'Dismiss request')
        ]
      ];
    });

    return (needsApproval.length
      ? toolbar('Pay-after orders to review') + '<div class="ticket-grid">'
      + needsApproval.map(ticket).join('') + '</div>'
      : '')
      + (issues.length
        ? toolbar('Kitchen issues') + '<div class="ticket-grid">' + issues.map(ticket).join('') + '</div>'
        : '')
      + serviceTableMap() + toolbar('Bill out requests')
      + table(['Table', 'Order', 'Balance due', 'Requested', 'Actions'], requests, 'No open bill requests.')
      + toolbar('Awaiting cash payment')
      + (awaiting.length
        ? '<div class="ticket-grid">' + awaiting.map(ticket).join('') + '</div>'
        : empty('No orders awaiting payment.'))
      + toolbar('Assistance requests') + table(
        ['Table', 'Branch', 'Request', 'Requested', 'Action'],
        state.data.assistance.filter(row => row.kind !== 'bill').map(row =>
          [
            esc(row.tableName),
            esc(branch(row.branch)),
            assistanceLabel(row.kind),
            time(row.createdAt),
            assistanceActions(row)
          ]),
        'No open requests for assistance.'
      )
      + (partialTickets
        ? toolbar('Ready items · Other dishes still preparing') + '<div class="ticket-grid">'
        + partialTickets + '</div>'
        : '')
      + toolbar('Ready and served') + (ready.length
        ? '<div class="ticket-grid">' + ready.map(ticket).join('') + '</div>'
        : empty('No orders are ready to serve.'))
      + toolbar('Occupied tables') + table(
        ['Table', 'Guests', 'Orders', 'Action'],
        state.data.tables.flatMap(row => {
          const sessions = state.data.sessions.filter(session => session.table === row.code);
          if (!sessions.length) return [];
          return [
            [
              esc(row.name),
              sessions.length,
              state.data.orders.filter(order => sessions.some(session => session.id === order.session)).length,
              row.active ? edit('table-ready', row.code, 'Table ready') : 'Disabled'
            ]
          ];
        }),
        'Active guest sessions will appear here.'
      );
  }

  function editForm(type, id) {
    if (type === 'table-ready') {
      const row = state.data.tables.find(table => table.code === id);
      if (row) form(
        type,
        'Mark Table ' + row.name + ' ready',
        '<p>Confirm that all guests have left and the table is clean. KusinaFlow will check orders, payments, and requests before closing the visit.</p>'
        + '<input type="hidden" name="visit" value="' + (row.visit || 0) + '">',
        id
      );
      return;
    }
    if (type === 'reassign-serving') {
      const order = state.data.orders.find(row => row.id === id);
      if (!order || order.status !== 'ready' || state.data.role !== 'admin') return;
      const eligible = state.data.employees.filter(row => row.role === 'service')
        .map(row => [row.key, row.name || row.loginId || 'Service account']);
      form(
        type,
        'Reassign serving task',
        select('employee', 'Assign to', [['queue', 'Return to Service queue'], ...eligible], 'queue')
        + '<input type="hidden" name="servingVersion" value="' + esc(order.servingVersion ?? 0) + '">',
        id
      );

      return;
    }
  }

  function prepareInput(task, input) {
    if (task === 'table-ready') input.visit = Number(input.visit);
  }

  return { render: service, serviceTableMap, showServiceTable, editForm, prepareInput };
}
