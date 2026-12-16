// Shared basket fields for customer changes and administrator table orders.
// This only collects choices. The server rechecks menu prices, ownership and time.
import { esc, currency } from './formatting.js';

// Match the server's branchCatalog: a branch selects a menu, whose categories
// determine which dishes can be ordered at its tables.
export function tableOrderMenu(data, tableCode) {
  const table = data.tables.find(row => row.code === tableCode);
  if (!table) return [];
  const menuId = data.branches.find(row => row.id === table.branch)?.menuId || 'default';
  const categories = new Set(data.categories.filter(row => (row.menuId || 'default') === menuId).map(row => row.id));
  return data.menu.filter(item => categories.has(item.category));
}

// Keep each dish's quantity, add-ons and note together. Quantity zero is a
// removal choice; nothing is deleted from the saved order until confirmation.
function lineHTML(item, line = {}) {
  return '<fieldset data-edit-line="' + esc(item.id) + '"><legend>' + esc(item.name) + ' · ' + currency(item.price) + '</legend>'
    + '<label>Quantity (0 removes this dish)<input name="quantity" type="number" min="0" max="20" value="' + (line.quantity ?? 1) + '" required></label>'
    + item.options.map(option => '<label class="check"><input type="checkbox" name="option" value="' + esc(option.id) + '"'
      + (line.options?.some(row => (row.id ?? row) === option.id) ? ' checked' : '') + '>' + esc(option.name) + ' · ' + currency(option.price) + '</label>').join('')
    + '<label>Kitchen note<input name="notes" maxlength="250" value="' + esc(line.notes || '') + '"></label></fieldset>';
}

// Start with the saved choices, or an empty basket for an administrator.
// Adding dishes here changes this form only, not the customer's live ticket.
export function orderEditorHTML(menu, order = {}) {
  const lines = order.items || [];
  return '<label>Customer name<input name="customerName" maxlength="80" required autocomplete="given-name" value="' + esc(order.customerName || '') + '"></label>'
    + '<div data-edit-lines>' + lines.map(line => lineHTML(menu.find(item => item.id === line.id) || { ...line, price: line.amount / line.quantity }, line)).join('') + '</div>'
    + '<label>Add a dish<select name="newDish"><option value="">Choose a dish</option>' + menu.filter(item => item.available && !item.archived).map(item => '<option value="' + esc(item.id) + '">' + esc(item.name) + ' · ' + currency(item.price) + '</option>').join('') + '</select></label>'
    + '<button type="button" class="button light" data-add-order-line>Add dish</button>'
    + '<label>Whole-order note<textarea name="orderNote" maxlength="250" rows="2">' + esc(order.orderNote || '') + '</textarea></label>';
}

// Insert one selected dish without rebuilding the form and losing typed notes.
// Match the server's 30-line limit, then move focus to the new quantity field.
export function addOrderEditorLine(form, menu) {
  const item = menu.find(row => row.id === form.elements.newDish.value);
  if (!item || form.querySelectorAll('[data-edit-line]').length >= 30) return;
  form.querySelector('[data-edit-lines]').insertAdjacentHTML('beforeend', lineHTML(item));
  form.querySelector('[data-edit-line]:last-child input').focus();
  form.elements.newDish.value = '';
}

// Read fields within their own dish row so repeated field names do not mix
// up add-ons between dishes. Prices are deliberately omitted: the server owns them.
export function readOrderEditor(form) {
  return { customerName: form.elements.customerName.value, orderNote: form.elements.orderNote.value,
    lines: [...form.querySelectorAll('[data-edit-line]')].map(row => ({ id: row.dataset.editLine,
      quantity: Number(row.querySelector('[name="quantity"]').value),
      options: [...row.querySelectorAll('[name="option"]:checked')].map(input => input.value),
      notes: row.querySelector('[name="notes"]').value })).filter(row => row.quantity !== 0) };
}
