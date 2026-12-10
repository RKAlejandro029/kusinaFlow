// Promotion listing, editor, and active-checkbox conversion.
import { esc, notify } from '../app.js';
import { check, edit, field, select, table, toolbar } from './ui.js';

export function createPromotions(state, { menuItem, form }) {
  function promotions() {
    return toolbar('Menu promotions', edit('promotion', '', 'Add promotion'))
      + table(
        ['Promotion', 'Dish', 'Status', 'Action'],
        state.data.promotions.map(row => [
          esc(row.name),
          esc(menuItem(row.item)?.name),
          row.active ? 'Active' : 'Inactive',
          edit('promotion', row.id)
        ]),
        'No promotions have been added.'
      );
  }

  function editForm(type, id) {
    if (type === 'promotion') {
      const row = state.data.promotions.find(r => r.id === id) || {};
      if (!state.data.menu.length) return notify('Add a menu item first.', true);
      form(
        type,
        id ? 'Edit promotion' : 'Add promotion',
        field('name', 'Promotion name', row.name, 'required')
        + select('item', 'Promoted dish', state.data.menu.map(item =>
          [item.id, item.name]), row.item) + check('active', 'Active promotion', row.active ?? true),
        id
      );
    }
  }

  function prepareInput(task, input, values) {
    if (task === 'promotion') input.active = values.has('active');
  }

  return { render: promotions, editForm, prepareInput };
}
