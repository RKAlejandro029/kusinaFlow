// Menus, categories, dishes, photo input, and menu selection in the URL.
import { currency, esc, notify } from '../app.js';
import { area, check, command, edit, field, select, table, toolbar } from './ui.js';

async function asDataURL(file) {
  if (!file?.size) return '';
  if (file.size > 150 * 1024) throw new Error('Choose a photo under 150 KB.');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read the image.'));
    reader.readAsDataURL(file);
  });
}

export function menuFromUrl(data, url) {
  const id = url.searchParams.get('menu');

  return data.menus?.some(menu => menu.id === id) ? id : 'default';
}

export function createMenu(state, { content, menuItem, form, render, navigateStaff, basePath }) {
  function menu() {
    const selected = state.data.menus.find(row => row.id === state.selectedMenu);
    const categories = state.data.categories.filter(row => (row.menuId || 'default') === state.selectedMenu);
    const assigned = state.data.branches.filter(row => (row.menuId || 'default') === state.selectedMenu);

    return '<div class="admin-setup-picker">' + select('admin-menu', 'Menu', state.data.menus.map(row =>
      [row.id, row.name]), state.selectedMenu)
      + '<div class="actions">' + edit('menu', '', 'Add menu')
      + edit('menu', selected.id, 'Rename menu') + '</div></div>'
      + '<p class="muted">' + (assigned.length
        ? 'Served at ' + esc(assigned.map(row => row.name).join(', ')) + '.'
        : 'No branches use this menu yet. Assign it from the branch settings.') + '</p>'
      + toolbar('Dishes', categories.length ? edit('menu-item', '', 'Add menu item') : '')
      + table(
        ['Dish', 'Category', 'Price', 'Availability', 'Actions'],
        state.data.menu.filter(item => categories.some(row => row.id === item.category)).map(item => [
          '<strong>' + esc(item.name) + '</strong>' + (item.featured ? '<small>Featured</small>' : ''),
          esc(state.data.categories.find(row => row.id === item.category)?.name),
          currency(item.price),
          item.available ? 'Available' : 'Sold out',
          '<div class="actions">' + edit('menu-item', item.id)
          + command('menu-item', item.id, item.available ? 'Mark sold out' : 'Make available', 'data-toggle="true"')
          + command('menu-item', item.id, 'Archive', 'data-archive="true"') + '</div>'
        ]),
        categories.length
          ? 'No dishes in this menu yet.'
          : 'Add a category before adding dishes.'
      )
      + toolbar('Categories', edit('category', '', 'Add category'))
      + table(
        ['Name', 'Actions'],
        categories.map(row => [
          esc(row.name),
          '<div class="actions">' + edit('category', row.id)
          + command('category', row.id, 'Archive', 'data-archive="true"') + '</div>'
        ]),
        'Add a category before creating a dish.'
      );
  }

  function editForm(type, id) {
    if (type === 'menu-item') {
      const row = menuItem(id) || {};
      const menuId = state.data.categories.find(c => c.id === row.category)?.menuId
        || (id ? 'default' : state.selectedMenu);
      const categories = state.data.categories.filter(c => (c.menuId || 'default') === menuId);
      if (!categories.length) return notify('Create a menu category first.', true);
      form(
        type,
        id ? 'Edit menu item' : 'Add menu item',
        field('name', 'Dish name', row.name, 'required maxlength="100"')
        + select('category', 'Category', categories.map(c => [c.id, c.name]), row.category)
        + field(
          'price',
          'Price (₱)',
          row.price !== undefined ? row.price / 100 : '',
          'type="number" min="0" step="0.01" required'
        )
        + area('description', 'Description', row.description)
        + field('prepStation', 'Kitchen station (optional)', row.prepStation, 'maxlength="40"')
        + field('allergens', 'Allergens', row.allergens)
        + field('dietary', 'Dietary information', row.dietary)
        + '<label>HTTPS image URL<input type="url" name="image" value="'
        + esc(row.image?.startsWith('https://') ? row.image : '') + '"></label>'
        + '<label>Upload food image (up to 150 KB)<input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label>'
        + area(
          'options',
          'Add-ons (one per line, name | price in pesos)',
          row.options?.map(o => o.name + ' | ' + o.price / 100).join('\n')
        )
        + '<label>Suggested pairings<select name="pairs" multiple>' + state.data.menu.filter(item =>
          item.id !== id).map(item => '<option value="' + esc(item.id) + '"'
            + (row.pairs?.includes(item.id) ? ' selected' : '') + '>' + esc(item.name) + '</option>')
          .join('') + '</select></label>'
        + check('available', 'Available for ordering', row.available
          ?? true) + check('featured', 'Feature this dish', row.featured),
        id
      );
    }
    if (type === 'category' || type === 'menu') {
      const row = (type === 'category' ? state.data.categories : state.data.menus).find(r => r.id === id);
      form(
        type,
        (id ? 'Edit ' : 'Add ') + type,
        field('name', type === 'menu' ? 'Menu name' : 'Category name', row?.name, 'required maxlength="100"'),
        id
      );
    }
  }

  async function prepareInput(task, input, values, id) {
    if (task === 'menu-item' && !input.archive) {
      input.image = await asDataURL(values.get('photo')) || input.image;
      delete input.photo;
      input.price = Math.round(Number(input.price) * 100);
      input.options = input.options.split('\n').filter(s => s.trim()).map(s => {
        const [name, price] = s.split('|');

        return { name, price: price?.trim() ? Math.round(Number(price) * 100) : null };
      });
      input.pairs = values.getAll('pairs');
      input.available = values.has('available');
      input.featured = values.has('featured');
    }
    if (task === 'category' && !id) input.menuId = state.selectedMenu;
  }

  function changeMenu(value) {
    state.selectedMenu = value;
    const url = new URL(location.href);
    url.searchParams.set('menu', state.selectedMenu);
    history.replaceState(history.state, '', url);
    render();
    content.querySelector('[name="admin-menu"]').focus();

    return;
  }

  function afterSave(input) {
    state.selectedMenu = state.data.menus.find(menu => menu.name === input.name.trim())?.id || 'default';
    const url = new URL(basePath + '/menu', location.origin);
    url.searchParams.set('menu', state.selectedMenu);
    navigateStaff(url, { view: 'menu' }, true);
  }

  return { render: menu, editForm, prepareInput, changeMenu, afterSave };
}
