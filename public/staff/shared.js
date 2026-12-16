// Shared staff labels, role navigation and reusable escaped form/table markup.
import { ui } from '../i18n.js';
import { esc } from '../shared/formatting.js';

export const sections = {
  admin: ['Overview', 'Orders', 'Kitchen', 'Service', 'Menu', 'Tables', 'People', 'Payments', 'Analytics', 'Promotions', 'Settings'],
  kitchen: ['Kitchen', 'Orders'], service: ['Service', 'Orders']
};

export const views = {
  Overview: ['Overview', 'Admin dashboard', 'Set up your restaurant and check what needs attention.'],
  Orders: ['All orders', 'All orders', 'Find orders by table, date, payment, or preparation status.'],
  Kitchen: ['Kitchen', 'Kitchen order queue', 'Prepare paid orders and pay-after orders accepted by Service.'],
  Service: ['Service', 'Service desk', 'Handle bill requests, collect cash, and serve ready orders.'],
  Analytics: ['Sales', 'Sales dashboard'],
  Settings: ['Settings', 'Admin configuration']
};

export const adminGroups = [
  ['Live', [['Overview', 'Overview', 'M12 2v2m0 16v2M2 12h2m16 0h2M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z'], ['Kitchen', 'Kitchen', 'M12 3c2 4-2 5 1 8l2-3c2 3 3 4 3 7a6 6 0 0 1-12 0c0-4 4-6 6-12Z'], ['Service', 'Service desk', 'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z'], ['Orders', 'Orders', 'M5 3h14v18l-4-2-3 2-3-2-4 2zM8 8h8m-8 4h8']]],
  ['Manage', [['Menu', 'Menu', 'M4 4h14v16H4zM8 8h6m-6 4h6'], ['Tables', 'Tables & QR', 'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h3v3h-3zm4 4h3v3h-3z'], ['People', 'Team', 'M15 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM3 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2'], ['Promotions', 'Promos', 'M3 3h8l10 10-8 8L3 11zM7 7h.01']]],
  ['Reports', [['Analytics', 'Insights', 'M3 20h18M4 15l5-5 4 3 7-8m-5 0h5v5'], ['Payments', 'Payments', 'M3 5h18v14H3zm0 5h18m-14 5h3']]],
  ['System', [['Settings', 'Settings', 'M3 6h6m4 0h8M3 12h11m4 0h3M3 18h3m4 0h11M9 4v4m5 2v4M6 16v4']]]
];

export const adminIcon = path => '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' + path + '"/></svg>';

export const roleNames = { admin: 'Admin', kitchen: 'Kitchen', service: 'Service' };

export const assistanceLabel = kind => ({ waiter: 'Call waiter', water: 'Drinking water', utensils: 'Extra utensils', napkins: 'Napkins', table: 'Table assistance' })[kind] || 'Call waiter';

export const orderSteps = {
  received: [['preparing', 'Start preparing', 'admin kitchen'], ['rejected', 'Reject order', 'admin kitchen service'], ['cancelled', 'Cancel order', 'admin']],
  confirmed: [['preparing', 'Start preparing', 'admin kitchen'], ['cancelled', 'Cancel order', 'admin']],
  preparing: [['ready', 'Mark ready', 'admin kitchen']],
  ready: [['served', 'Mark served', 'admin service']],
  served: [['completed', 'Complete order', 'admin service']]
};

export const field = (name, title, value = '', attrs = '') => '<label>' + ui(title) + '<input name="' + name + '" value="' + esc(value) + '" ' + attrs + '></label>';

export const area = (name, title, value = '') => '<label>' + ui(title) + '<textarea name="' + name + '" rows="3">' + esc(value) + '</textarea></label>';

export const check = (name, title, enabled) => '<label class="check"><input type="checkbox" name="' + name + '"' + (enabled ? ' checked' : '') + '>' + ui(title) + '</label>';

export const select = (name, title, options, chosen) => '<label>' + ui(title) + '<select name="' + name + '" aria-label="' + esc(title) + '" required>' + options.map(([value, label]) =>
  '<option value="' + esc(value) + '"' + (value === chosen ? ' selected' : '') + '>' + esc(label) + '</option>').join('') + '</select></label>';

export const empty = copy => '<p class="empty">' + ui(copy) + '</p>';

export const edit = (type, id, title = 'Edit') => '<button class="button light small" data-edit="' + type + '" data-id="' + esc(id) + '">' + ui(title) + '</button>';

export const command = (task, id, title, extra = '') => '<button class="button light small" data-task="' + task + '" data-id="' + esc(id) + '" ' + extra + '>' + ui(title) + '</button>';

export function table(head, rows, fallback) {
  return rows.length ? '<div class="table-scroll"><table role="table"><thead role="rowgroup"><tr role="row">' + head.map(label => '<th scope="col" role="columnheader">' + ui(label) + '</th>').join('') + '</tr></thead><tbody role="rowgroup">'
    + rows.map(cells => '<tr role="row">' + cells.map((cell, i) => '<td role="cell"><span class="cell-label" aria-hidden="true">' + ui(head[i]) + '</span><div>' + cell + '</div></td>').join('') + '</tr>').join('') + '</tbody></table></div>' : empty(fallback);
}

export async function asDataURL(file) {
  if (!file?.size) return '';
  if (file.size > 150 * 1024) throw new Error('Choose a photo under 150 KB.');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read the image.'));
    reader.readAsDataURL(file);
  });
}
