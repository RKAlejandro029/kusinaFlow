// Table and branch administration, including QR access and branch/menu assignments.
import { esc } from '../../shared/formatting.js';

export function createTablesIndex(getContext) {
  // Render table setup and branch configuration using the latest snapshot.
  // Buttons open editors or table-entry QR dialogs through events.js. Creating a
  // table affects later guest visits; a QR here opens the menu, not a payment.
  function tables() {
    const { data, serviceTableMap, toolbar, edit, table, branch } = getContext();

    if (data.role === 'service') return serviceTableMap();
    return toolbar('Restaurant tables', data.role === 'admin' ? edit('table', '', 'Add table') : '')
      + table(['Table', 'Branch', 'Availability', 'Sessions', 'Actions'], data.tables.map(row => [
        '<strong>Table ' + esc(row.name) + '</strong>', esc(branch(row.branch)), row.active ? 'Open' : 'Disabled',
        data.sessions.filter(session => session.table === row.code).length,
        '<div class="actions">' + (data.role === 'admin' ? edit('table', row.code) : '')
          + '<button class="button light small" data-qr="' + esc(row.code) + '">Table QR</button></div>'
      ]), 'No tables yet. Add a table to generate its QR code.')
      + (data.role === 'admin' ? toolbar('Branches', edit('branch', '', 'Add branch'))
      + table(['Branch', 'Menu', 'Ordering', 'Tables', 'Action'], data.branches.map(row => [
        esc(row.name) + (row.address ? '<small>' + esc(row.address) + '</small>' : ''),
        esc(data.menus.find(menu => menu.id === (row.menuId || 'default'))?.name || 'Main menu'),
        row.orderingPaused ? 'Paused' : row.opensAt && row.closesAt ? esc(row.opensAt + '–' + row.closesAt) + ' daily' : '24 hours',
        data.tables.filter(t => t.branch === row.id).length, edit('branch', row.id, 'Edit branch')
      ]), 'No branches yet.') : '');
  }

  return { tables };
}
