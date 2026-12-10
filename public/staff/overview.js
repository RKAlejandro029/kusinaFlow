// Admin setup shortcuts, daily metrics, attention tickets, and guest feedback.
import { currency, esc } from '../app.js';
import { edit, empty, table, toolbar } from './ui.js';

export function createOverview(state, { slug, basePath, ticket }) {
  function overview() {
    const stats = state.data.analytics;
    const counts = Object.fromEntries(
      ['received', 'preparing', 'ready', 'completed'].map(status =>
        [status, state.data.orders.filter(row => row.status === status).length])
    );
    const setupRows = [
      [
        'Restaurant profile',
        'Business name, taxes, and service charge',
        edit('settings', '', 'Edit business details')
      ],
      ['Branches', state.data.branches.length + ' configured', edit('branch', '', 'Add branch')],
      ['Tables & QR codes', state.data.tables.length + ' configured', edit('table', '', 'Add table')],
      ['Menus', state.data.menus.length + ' configured', edit('menu', '', 'Add menu')]
    ];

    return '<section class="admin-setup"><h2><span data-copy="Business setup">Business setup</span></h2><ul class="setup-list">'
      + setupRows.map(([label, hint, action]) =>
        '<li><div><strong>' + label + '</strong><small>' + hint + '</small></div>' + action + '</li>')
        .join('') + '</ul>'
      + '<div class="actions"><a class="inline-link" href="' + basePath
      + '/tables">Manage branches and table QRs</a>'
      + '<a class="inline-link" href="' + basePath + '/menu">Manage menus</a></div></section>'
      + '<div class="metrics">' + [
        ['Orders today', stats.today],
        ['Sales today', currency(stats.daily)],
        ['Awaiting confirmation', counts.received],
        ['Preparing', counts.preparing],
        ['Ready', counts.ready],
        ['Completed', counts.completed]
      ]
        .map(([title, value]) =>
          '<article><span>' + title + '</span><strong>' + value + '</strong></article>').join('') + '</div>'
      + toolbar(
        'Needs attention',
        '<a class="button light small" href="/staff/' + slug + '/orders">View orders</a>'
      )
      + (counts.received
        ? '<div class="ticket-grid">' + state.data.orders.filter(row =>
          row.status === 'received').map(ticket).join('') + '</div>'
        : empty('No orders awaiting confirmation.'))
      + toolbar(
        'Sales and ordering trends',
        '<a class="button light small" href="/staff/' + slug + '/analytics">View analytics</a>'
      )
      + toolbar('Recent guest feedback') + table(
        ['Order', 'Table', 'Overall', 'Details'],
        state.data.orders
          .filter(order => order.feedback).sort((a, b) =>
            Date.parse(b.feedback.at) - Date.parse(a.feedback.at)).slice(0, 20).map(order =>
              [
                '#' + order.number,
                esc(order.tableName),
                order.feedback.rating + ' / 5',
                esc(order.feedback.comment) + '<small>' + Object.entries(order.feedback.categories)
                  .map(([name, score]) =>
                    esc(
                      ({
                        food: 'Food',
                        service: 'Service',
                        wait: 'Waiting time',
                        cleanliness: 'Cleanliness',
                        value: 'Value'
                      })[name] || name
                    ) + ' ' + score + '/5').join(' · ') + '</small>'
              ]),
        'Guest ratings appear here after feedback is submitted.'
      );
  }

  return { render: overview };
}
