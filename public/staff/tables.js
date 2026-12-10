// Table and branch configuration plus QR display, download, and print controls.
import { esc, qrURL } from '../app.js';
import { check, edit, field, select, table, toolbar } from './ui.js';

export function createTables(state, { slug, branch, serviceTableMap, showModal, form }) {
  const guestUrl = code => location.origin + '/r/' + slug + '/' + code;

  function tables() {
    if (state.data.role === 'service') return serviceTableMap();
    return toolbar('Restaurant tables', state.data.role === 'admin' ? edit('table', '', 'Add table') : '')
      + table(
        ['Table', 'Branch', 'Availability', 'Sessions', 'Actions'],
        state.data.tables.map(row => [
          '<strong>Table ' + esc(row.name) + '</strong>',
          esc(branch(row.branch)),
          row.active ? 'Open' : 'Disabled',
          state.data.sessions.filter(session => session.table === row.code).length,
          '<div class="actions">' + (state.data.role === 'admin' ? edit('table', row.code) : '')
          + '<button class="button light small" data-qr="' + esc(row.code) + '">Table QR</button></div>'
        ]),
        'No tables yet. Add a table to generate its QR code.'
      )
      + (state.data.role === 'admin'
        ? toolbar('Branches', edit('branch', '', 'Add branch'))
        + table(
          ['Branch', 'Menu', 'Ordering', 'Tables', 'Action'],
          state.data.branches.map(row => [
            esc(row.name) + (row.address ? '<small>' + esc(row.address) + '</small>' : ''),
            esc(state.data.menus.find(menu => menu.id === (row.menuId || 'default'))?.name || 'Main menu'),
            row.orderingPaused
              ? 'Paused'
              : row.opensAt && row.closesAt
                ? esc(row.opensAt + '–' + row.closesAt) + ' daily'
                : '24 hours',
            state.data.tables.filter(t => t.branch === row.id).length,
            edit('branch', row.id, 'Edit branch')
          ]),
          'No branches yet.'
        )
        : '');
  }

  function editForm(type, id) {
    if (type === 'table') {
      const row = state.data.tables.find(t => t.code === id) || {};
      if (!state.data.branches.length) return editForm('branch', '');
      form(
        type,
        id ? 'Edit table' : 'Add table',
        field('name', 'Table number', row.name, 'required maxlength="28"')
        + select('branch', 'Branch', state.data.branches.map(b => [b.id, b.name]), row.branch)
        + check('active', 'Accept orders', row.active ?? true)
        + '<p class="muted">After saving, open Tables to download or print its QR code.</p>',
        id
      );
    }
    if (type === 'branch') {
      const row = state.data.branches.find(r => r.id === id) || {};
      form(
        type,
        id ? 'Edit branch' : 'Add branch',
        field('name', 'Branch name', row.name, 'required maxlength="100"')
        + field('address', 'Address', row.address, 'maxlength="250"')
        + select(
          'menuId',
          'Menu served at this branch',
          state.data.menus.map(menu => [menu.id, menu.name]),
          row.menuId || 'default'
        )
        + '<p class="muted" id="branch-hours-help">Daily hours in Philippine time. Leave both blank for 24-hour ordering.</p><div class="branch-hours">'
        + field('opensAt', 'Opens at', row.opensAt, 'type="time" aria-describedby="branch-hours-help"')
        + field('closesAt', 'Closes at', row.closesAt, 'type="time" aria-describedby="branch-hours-help"')
        + '</div>'
        + check('orderingPaused', 'Pause new orders at this branch', row.orderingPaused),
        id
      );
    }
  }

  function prepareInput(task, input, values, id) {
    if (task === 'table') {
      delete input.id;
      input.code = id;
      input.active = values.has('active');
    }
    if (task === 'branch') input.orderingPaused = values.has('orderingPaused');
  }

  function showQR(code) {
    const row = state.data.tables.find(t => t.code === code);
    const link = guestUrl(code);
    showModal(
      'Table ' + row.name + ' QR',
      '<div class="qr-print"><img width="230" height="230" src="' + qrURL(link)
      + '" alt="Scannable table QR code">'
      + '<p>' + esc(state.data.name) + ' · Table ' + esc(row.name) + '</p><a href="' + esc(link)
      + '">Open table menu</a></div><div class="actions">'
      + '<a class="button" href="' + qrURL(link)
      + '" download="kusinaflow-table-qr.svg">Download QR code</a><button class="button light" data-print>Print QR code</button></div>'
    );
  }

  return { render: tables, editForm, prepareInput, showQR };
}
