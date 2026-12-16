// Staff edit forms: builds fields for the selected feature; events.js submits and normalizes values.
import { esc } from '../shared/formatting.js';
import { orderEditorHTML, tableOrderMenu } from '../shared/order-editor.js';

export function createForms(getContext) {
  // Called by events.js for a data-edit button. Resolve the record from current
  // context, choose its field layout, and hand the HTML to dialogs.form().
  // This builds editors only; events.js handles conversion and submission.
  function editForm(type, id) {
    const { data, form, select, area, menuItem, selectedMenu, notify, field, check, showModal } = getContext();

    if (type === 'table-order') {
      const row = data.tables.find(table => table.code === id);
      if (!row || data.role !== 'admin') return;
      form(type, 'Add Pay later order · Table ' + row.name,
        '<p>Choose dishes and enter who this order is for. Service reviews it after the configured edit period.</p>'
        + '<input type="hidden" name="visit" value="' + (row.visit || 0) + '">'
        + '<input type="hidden" name="key" value="' + crypto.randomUUID() + '">'
        + orderEditorHTML(tableOrderMenu(data, id)), id);
      return;
    }
    if (type === 'table-ready') {
      const row = data.tables.find(table => table.code === id);
      if (row) form(type, 'Clear Table ' + row.name + ' for next guests',
        '<p>Confirm that all guests have left and the table is clean. KusinaFlow will check orders, payments, and requests before closing the visit.</p>'
        + '<input type="hidden" name="visit" value="' + (row.visit || 0) + '">', id);
      return;
    }
    if (type === 'reassign-serving') {
      const order = data.orders.find(row => row.id === id);
      if (!order || order.status !== 'ready' || data.role !== 'admin') return;
      const eligible = data.employees.filter(row => row.role === 'service')
        .map(row => [row.key, row.name || row.loginId || 'Service account']);
      form(type, 'Reassign serving task', select('employee', 'Assign to', [['queue', 'Return to Service queue'], ...eligible], 'queue')
        + '<input type="hidden" name="servingVersion" value="' + esc(order.servingVersion ?? 0) + '">', id);
      return;
    }
    if (type === 'flag-kitchen' || type === 'resolve-kitchen') {
      form(type, type === 'flag-kitchen' ? 'Flag kitchen issue' : 'Resolve kitchen issue',
        area('reason', type === 'flag-kitchen' ? 'What happened?' : 'How was it resolved?'), id);
      return;
    }
    if (type === 'menu-item') {
      const row = menuItem(id) || {};
      const menuId = data.categories.find(c => c.id === row.category)?.menuId || (id ? 'default' : selectedMenu);
      const categories = data.categories.filter(c => (c.menuId || 'default') === menuId);
      if (!categories.length) return notify('Create a menu category first.', true);
      form(type, id ? 'Edit menu item' : 'Add menu item', field('name', 'Dish name', row.name, 'required maxlength="100"')
        + select('category', 'Category', categories.map(c => [c.id, c.name]), row.category)
        + field('price', 'Price (₱)', row.price !== undefined ? row.price / 100 : '', 'type="number" min="0" step="0.01" required')
        + area('description', 'Description', row.description) + field('prepStation', 'Kitchen station (optional)', row.prepStation, 'maxlength="40"')
        + field('allergens', 'Allergens', row.allergens) + field('dietary', 'Dietary information', row.dietary)
        + '<label>HTTPS image URL<input type="url" name="image" value="' + esc(row.image?.startsWith('https://') ? row.image : '') + '"></label>'
        + '<label>Upload food image (up to 150 KB)<input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label>'
        + area('options', 'Add-ons (one per line, name | price in pesos)', row.options?.map(o => o.name + ' | ' + o.price / 100).join('\n'))
        + '<label>Suggested pairings<select name="pairs" multiple>' + data.menu.filter(item => item.id !== id).map(item => '<option value="' + esc(item.id) + '"'
          + (row.pairs?.includes(item.id) ? ' selected' : '') + '>' + esc(item.name) + '</option>').join('') + '</select></label>'
        + check('available', 'Available for ordering', row.available ?? true) + check('featured', 'Feature this dish', row.featured), id);
    }
    if (type === 'table') {
      const row = data.tables.find(t => t.code === id) || {};
      if (!data.branches.length) return editForm('branch', '');
      form(type, id ? 'Edit table' : 'Add table', field('name', 'Table number', row.name, 'required maxlength="28"')
        + select('branch', 'Branch', data.branches.map(b => [b.id, b.name]), row.branch)
        + check('active', 'Accept orders', row.active ?? true)
        + '<p class="muted">After saving, open Tables to download or print its QR code.</p>', id);
    }
    if (type === 'category' || type === 'menu') {
      const row = (type === 'category' ? data.categories : data.menus).find(r => r.id === id);
      form(type, (id ? 'Edit ' : 'Add ') + type, field('name', type === 'menu' ? 'Menu name' : 'Category name', row?.name, 'required maxlength="100"'), id);
    }
    if (type === 'branch') {
      const row = data.branches.find(r => r.id === id) || {};
      form(type, id ? 'Edit branch' : 'Add branch', field('name', 'Branch name', row.name, 'required maxlength="100"')
        + field('address', 'Address', row.address, 'maxlength="250"')
        + select('menuId', 'Menu served at this branch', data.menus.map(menu => [menu.id, menu.name]), row.menuId || 'default')
        + '<p class="muted" id="branch-hours-help">Daily hours in Philippine time. Leave both blank for 24-hour ordering.</p><div class="branch-hours">'
        + field('opensAt', 'Opens at', row.opensAt, 'type="time" aria-describedby="branch-hours-help"')
        + field('closesAt', 'Closes at', row.closesAt, 'type="time" aria-describedby="branch-hours-help"') + '</div>'
        + check('orderingPaused', 'Pause new orders at this branch', row.orderingPaused), id);
    }
    if (type === 'employee') {
      const row = data.employees.find(r => r.key === id);
      const roles = [['service', 'Service'], ['kitchen', 'Kitchen'], ['admin', 'Admin']];
      if (row) roles.push(['revoked', 'Revoke access']);
      const fields = row ? '<p>' + esc(row.loginId || row.name || 'Existing account') + '</p>'
        : field('loginId', 'Email or user ID', '', 'required maxlength="254" autocapitalize="none" spellcheck="false" aria-describedby="staff-login-help"')
          + '<p class="muted" id="staff-login-help">Use a staff email address or choose a new ID such as kitchen-01.</p>'
          + field('password', 'Password', '', 'type="password" autocomplete="new-password" minlength="10" maxlength="128" aria-describedby="staff-password-help"')
          + '<p class="muted" id="staff-password-help">Use at least 10 characters for a new account. Leave blank when assigning a role to an existing account.</p>';
      form(type, row ? 'Edit staff role' : 'Assign staff role', fields + select('role', 'Role', roles, row?.role), id);
    }
    if (type === 'employee-password') {
      const row = data.employees.find(r => r.key === id);
      if (!row) return;
      showModal('Reset staff password', '<p>Set a new password for <strong>' + esc(row.loginId) + '</strong>.</p>'
        + '<form data-form="employee-password" data-id="' + esc(id) + '">'
        + field('password', 'New password', '', 'type="password" autocomplete="new-password" minlength="10" maxlength="128" required aria-describedby="staff-reset-help"')
        + '<p class="muted" id="staff-reset-help">Use at least 10 characters. Share the new password privately with the staff member.</p>'
        + '<button class="button">Save new password</button><p class="feedback" role="status"></p></form>');
    }
    if (type === 'promotion') {
      const row = data.promotions.find(r => r.id === id) || {};
      if (!data.menu.length) return notify('Add a menu item first.', true);
      form(type, id ? 'Edit promotion' : 'Add promotion', field('name', 'Promotion name', row.name, 'required')
        + select('item', 'Promoted dish', data.menu.map(item => [item.id, item.name]), row.item) + check('active', 'Active promotion', row.active ?? true), id);
    }
    if (type === 'settings') {
      const row = data.settings;
      form(type, 'Edit restaurant', field('name', 'Restaurant name', row.name, 'required')
        + area('description', 'Guest menu description', row.description)
        + field('taxBps', 'Tax (%)', row.taxBps / 100, 'type="number" min="0" max="100" step="0.01" required')
        + field('serviceBps', 'Service charge (%)', row.serviceBps / 100, 'type="number" min="0" max="100" step="0.01" required')
        + field('targetMinutes', 'Preparation target (minutes)', row.targetMinutes, 'type="number" min="1" max="240" required')
        + field('orderEditGraceSeconds', 'Pay later edit period (seconds)', row.orderEditGraceSeconds ?? 5, 'type="number" min="0" max="600" step="1" required')
        + '<p class="muted">5 = five seconds · 120 = two minutes · 0 = no editing. Applies to new Pay later orders. Service can accept after this period.</p>'
        + check('payAfterEnabled', 'Allow Pay later with Service approval', row.payAfterEnabled)
        + check('assistanceEnabled', 'Allow digital assistance requests', row.assistanceEnabled));
    }
  }

  return { editForm };
}
