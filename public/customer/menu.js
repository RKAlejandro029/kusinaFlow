// Customer menu, category icons, search and item customization. Missing or broken images reveal the category icon.
import { esc, currency } from '../shared/formatting.js';
import { ui } from '../i18n.js';

// Choose a semantic category icon from the configured category name. This is
// a visual fallback, not product recognition: an item without a photo inherits
// its category symbol. Unrecognized categories use the main-dish symbol.
function categorySymbol(name = '') {
  const value = name.toLowerCase();
  if (/drink|beverage|coffee|tea|inumin/.test(value)) return { label: 'Drink', path: '<path d="M6 8h12l-2 13H8L6 8ZM5 8h14M13 8l2-6h4M9 12h6"/>' };
  if (/dessert|sweet|panghimagas/.test(value)) return { label: 'Dessert', path: '<path d="m8 13 4 9 4-9M7 13h10M7 9a5 5 0 0 1 10 0 2 2 0 0 1 0 4H7a2 2 0 0 1 0-4Z"/>' };
  if (/side|snack|small|appetizer|starter|bite|pica/.test(value)) return { label: 'Small bites', path: '<path d="M3 12h18c0 5-4 8-9 8s-9-3-9-8ZM7 21h10M8 8V5m4 3V3m4 5V5"/>' };
  if (/meal|combo|rice|silog|set|kanin/.test(value)) return { label: 'Meal', path: '<rect x="3" y="4" width="18" height="16" rx="4"/><path d="M13 4v16M3 12h10M16 8h2m-2 4h2m-2 4h2"/>' };
  return { label: /all/.test(value) ? 'All dishes' : 'Main dish', path: '<circle cx="12" cy="12" r="6"/><path d="M2 3v5m3-5v5M2 6h3M3.5 8v13M21 3v18m0-18c-3 3-3 7 0 8"/>' };
}

function categoryIcon(symbol) {
  return '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + symbol.path + '</svg>';
}

export function createMenu(getContext) {
  // Filter current menu items by selected category and search text, then group
  // them under category headings. Keep the icon behind any photo; removing a broken
  // image reveals it. Buttons emit data-item/data-quick-add for the controller.
  function refreshMenu() {
    const { data, category, search, photos } = getContext();

    const list = document.querySelector('#menu-list');
    if (!list) return;
    // Choose what the customer can see right now: the selected category plus
    // any words typed in Search. The restaurant’s saved menu is not changed.
    const found = data.menu.filter(item => (!category || item.category === category)
      && (item.name + ' ' + item.description + ' ' + item.dietary).toLowerCase().includes(search.toLowerCase()));
    const dish = item => {
      // Use the dish’s photo when it has one. Otherwise leave the category icon
      // visible so a customer can still recognize a drink, meal, side or dessert.
      const photo = item.image || photos[item.id];
      const symbol = categorySymbol(data.categories.find(row => row.id === item.category)?.name);
      return '<article class="dish"><div class="dish-photo"><span class="dish-category-symbol">' + categoryIcon(symbol) + '<span>' + esc(symbol.label) + '</span></span>' + (photo ? '<img src="' + esc(photo) + '" alt="" width="96" height="96" loading="lazy" referrerpolicy="no-referrer">' : '') + '</div><div class="dish-details"><h3>' + esc(item.name) + '</h3><p>' + esc(item.description) + '</p>'
        + (item.dietary ? '<small>' + esc(item.dietary) + '</small>' : '') + '</div><div class="dish-action"><strong class="dish-price">' + currency(item.price) + '</strong>'
        + (!item.available ? '<span class="sold-out"><span data-copy="Sold out">Sold out</span></span>' : data.orderingMessage ? '' : '<button class="button light" '
          + (item.options.length ? 'data-item' : 'data-quick-add') + '="' + esc(item.id) + '" aria-label="'
          + (item.options.length ? 'Customize and add ' : 'Add ') + esc(item.name) + '">+ Add</button>') + '</div></article>';
    };
    const groups = new Map(data.categories.map(row => [row.id, { name: row.name, items: [] }]));
    groups.set('', { name: 'More dishes', items: [] });
    for (const item of found) (groups.get(item.category) || groups.get('')).items.push(item);
    list.innerHTML = found.length ? [...groups.values()].filter(group => group.items.length).map(group =>
      '<section class="menu-group"><h2>' + esc(group.name) + '</h2><div class="dish-grid">' + group.items.map(dish).join('') + '</div></section>').join('')
      : '<p class="empty">No dishes match your search.</p>';
    // If a photo cannot load, remove the failed picture so the category icon
    // underneath is shown instead of a broken-image symbol.
    list.querySelectorAll('img').forEach(img => img.addEventListener('error', () => img.remove(), { once: true }));
    document.querySelectorAll('[data-category]').forEach(button => {
      const selected = button.dataset.category === category;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    const reco = document.querySelector('#recommendations');
    reco.innerHTML = !data.orderingMessage && data.recommendations.length ? '<h2>' + ui('Suggested dishes') + '</h2><div class="actions">'
      + data.recommendations.map(item => '<button class="button light" data-item="' + esc(item.id) + '">' + esc(item.name) + '</button>').join('') + '</div>' : '';
  }

  function showMenu() {
    const state = getContext();
    const { content, icon, data, refreshMenu, refreshCart } = getContext();

    content.innerHTML = '<div class="menu-tools"><label class="search">' + icon('search') + '<span class="sr-only"><span data-copy="Search the menu">Search the menu</span></span><input id="search" type="search" placeholder="Search the menu" data-copy-placeholder="Search the menu" value="' + esc(state.search) + '"></label>'
      + '<div class="chips">' + [{ id: '', name: 'All dishes' }, ...data.categories].map(row => '<button data-category="' + esc(row.id) + '">' + categoryIcon(categorySymbol(row.name)) + '<span>' + esc(row.name) + '</span></button>').join('') + '</div></div>'
      + '<div id="menu-list"></div><section id="recommendations" class="recommendations"></section><div class="cart-bar" hidden></div>';
    document.querySelector('#search').addEventListener('input', event => { state.search = event.target.value; refreshMenu(); });
    refreshMenu();
    refreshCart();
  }

  // Open quantity, add-ons and kitchen-note fields for an available item.
  // The displayed total helps the guest choose; checkout still re-quotes all
  // prices on the server before placing an order.
  function customize(item) {
    const { data, modal, dialog, amount } = getContext();

    if (!item?.available || data.orderingMessage) return;
    modal(item.name, '<p>' + esc(item.description) + '</p>' + (item.allergens ? '<p class="muted">Allergens · ' + esc(item.allergens) + '</p>' : '')
      + '<form id="customize" data-id="' + esc(item.id) + '">' + (item.options.length ? '<fieldset><legend><span data-copy="Add-ons">Add-ons</span></legend>' + item.options.map(option => '<label class="check"><input type="checkbox" name="option" value="' + esc(option.id) + '">' + esc(option.name) + ' · ' + currency(option.price) + '</label>').join('') + '</fieldset>' : '')
      + '<label><span data-copy="Quantity">Quantity</span><input type="number" name="quantity" min="1" max="20" value="1" required></label><label>Kitchen notes<textarea name="notes" maxlength="250" rows="2"></textarea></label><button class="button">Add to cart · ' + currency(item.price) + '</button></form>');
    dialog.querySelector('form').addEventListener('input', event => {
      const current = new FormData(event.currentTarget);
      const price = amount(item, { quantity: Number(current.get('quantity')), options: current.getAll('option') });
      event.currentTarget.querySelector('button').textContent = 'Add to cart · ' + currency(price);
    });
  }

  return { refreshMenu, showMenu, customize };
}
