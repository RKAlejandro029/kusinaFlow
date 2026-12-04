import { readFile, writeFile } from 'node:fs/promises';

function edit(source, anchor, replacement) {
  const updated = source.replace(anchor, replacement);
  if (updated === source) throw new Error('Station readiness source did not match ' + anchor);
  return updated;
}

const apiFile = new URL('../server/api.mjs', import.meta.url);
const ordersFile = new URL('../server/orders.mjs', import.meta.url);
const manageFile = new URL('../server/manage.mjs', import.meta.url);
let [api, orders, manage] = await Promise.all([apiFile, ordersFile, manageFile].map(file => readFile(file, 'utf8')));

api = edit(api, "'undo-ready', 'flag-kitchen'", "'undo-ready', 'item-ready', 'flag-kitchen'");
api = edit(api, "order.status = 'preparing';", "order.status = 'preparing';\n              for (const item of order.items) delete item.readyAt;");
api = edit(api, "} else if (task === 'flag-kitchen') {", [
  "} else if (task === 'item-ready') {",
  "              requireThat(role === 'kitchen' || role === 'admin', 'Only Kitchen or Admin can mark an item ready.', 403);",
  "              requireThat(releasedToKitchen(order) && order.items.some(line => line.prepStation), 'Item readiness is unavailable for this order.', 409);",
  "              const prep = order.history.findLast(row => row.status === 'preparing');",
  "              requireThat(prep && prep.at === input.prepAt, 'This ticket changed. Refresh before marking an item ready.', 409);",
  "              requireThat((typeof input.line === 'string' || typeof input.line === 'number') && /^\\d+$/.test(String(input.line)), 'Choose an order item.', 400);",
  "              const line = order.items[Number(input.line)];",
  "              requireThat(line, 'Order item not found.', 404);",
  "              if (line.readyAt && ['preparing', 'ready'].includes(order.status)) return { ok: true };",
  "              requireThat(order.status === 'preparing', 'Only in-progress orders can be updated item by item.', 409);",
  "              requireThat(!order.kitchenIssue || order.kitchenIssue.resolvedAt, 'Resolve the kitchen issue first.', 409);",
  "              line.readyAt = new Date().toISOString();",
  "              if (order.items.every(item => item.readyAt)) updateStatus(order, role, 'ready');",
  "            } else if (task === 'flag-kitchen') {"
].join('\n'));

orders = edit(orders, 'const note = clean(orderNote, 250);', [
  "for (const line of order.items) {",
  "    const station = clean(state.menu.find(item => item.id === line.id)?.prepStation, 40);",
  "    if (station) line.prepStation = station;",
  "  }",
  "  const note = clean(orderNote, 250);"
].join('\n'));

manage = edit(manage, 'export function manage(state, action, input) {', 'function manageRecord(state, action, input) {');
manage += [
  '',
  'export function manage(state, action, input) {',
  '  const previousLength = state.menu.length;',
  '  const result = manageRecord(state, action, input);',
  "  if (action !== 'menu-item' || typeof input.prepStation !== 'string') return result;",
  '  const dish = input.id ? state.menu.find(item => item.id === input.id)',
  '    : state.menu.length === previousLength + 1 ? state.menu.at(-1) : null;',
  '  if (dish) {',
  '    const station = clean(input.prepStation, 40);',
  '    if (station) dish.prepStation = station;',
  '    else delete dish.prepStation;',
  '  }',
  '  return result;',
  '}',
  ''
].join('\n');

await Promise.all([writeFile(apiFile, api), writeFile(ordersFile, orders), writeFile(manageFile, manage)]);
