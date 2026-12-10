// Menu administration screen: lists dishes and categories for the currently selected menu.
import { esc, currency } from '../../shared/formatting.js';

export function createMenuIndex(getContext) {
  // Read the selected menu and list its categories/dishes plus branches using it.
  // Edit/Add buttons emit data-edit for forms.js; availability/archive buttons
  // emit data-task for events.js. This function reads data and returns HTML only.
  function menu() {
    const { data, selectedMenu, select, edit, toolbar, table, command } = getContext();

    const selected = data.menus.find(row => row.id === selectedMenu);
    const categories = data.categories.filter(row => (row.menuId || 'default') === selectedMenu);
    const assigned = data.branches.filter(row => (row.menuId || 'default') === selectedMenu);
    return '<div class="admin-setup-picker">' + select('admin-menu', 'Menu', data.menus.map(row => [row.id, row.name]), selectedMenu)
      + '<div class="actions">' + edit('menu', '', 'Add menu') + edit('menu', selected.id, 'Rename menu') + '</div></div>'
      + '<p class="muted">' + (assigned.length ? 'Served at ' + esc(assigned.map(row => row.name).join(', ')) + '.'
        : 'No branches use this menu yet. Assign it from the branch settings.') + '</p>'
      + toolbar('Dishes', categories.length ? edit('menu-item', '', 'Add menu item') : '')
      + table(['Dish', 'Category', 'Price', 'Availability', 'Actions'], data.menu.filter(item => categories.some(row => row.id === item.category)).map(item => [
        '<strong>' + esc(item.name) + '</strong>' + (item.featured ? '<small>Featured</small>' : ''),
        esc(data.categories.find(row => row.id === item.category)?.name), currency(item.price), item.available ? 'Available' : 'Sold out',
        '<div class="actions">' + edit('menu-item', item.id) + command('menu-item', item.id, item.available ? 'Mark sold out' : 'Make available', 'data-toggle="true"')
          + command('menu-item', item.id, 'Archive', 'data-archive="true"') + '</div>'
      ]), categories.length ? 'No dishes in this menu yet.' : 'Add a category before adding dishes.')
      + toolbar('Categories', edit('category', '', 'Add category'))
      + table(['Name', 'Actions'], categories.map(row => [esc(row.name), '<div class="actions">' + edit('category', row.id)
        + command('category', row.id, 'Archive', 'data-archive="true"') + '</div>']), 'Add a category before creating a dish.');
  }

  return { menu };
}
