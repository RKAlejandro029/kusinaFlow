import { readFile, writeFile } from 'node:fs/promises';
const apiFile = new URL('../server/api.mjs', import.meta.url);
const orderFile = new URL('../server/orders.mjs', import.meta.url);
const [api, orders] = await Promise.all([readFile(apiFile, 'utf8'), readFile(orderFile, 'utf8')]);

function change(content, anchor, replacement) {
  if (!anchor.test(content)) throw new Error('KusinaFlow source did not match ' + anchor);
  return content.replace(anchor, replacement);
}

const nextApi = change(change(change(api,
  /'claim-serving',\s*'flag-kitchen'/,
  "'claim-serving', 'undo-ready', 'flag-kitchen'"),
  /if \(task === 'flag-kitchen'\) \{/,
  [
    "if (task === 'undo-ready') {",
    "              requireThat(role === 'kitchen' || role === 'admin', 'Only Kitchen or Admin can undo Ready.', 403);",
    "              requireThat(typeof input.readyAt === 'string' && input.readyAt.length > 0, 'Refresh this ticket before undoing Ready.', 400);",
    "              const last = order.history.at(-1);",
    "              if (order.status === 'preparing' && last?.undoReadyAt === input.readyAt) return { ok: true };",
    "              const ready = order.history.findLast(step => step.status === 'ready');",
    "              requireThat(order.status === 'ready' && ready?.at === input.readyAt,",
    "                'This ticket changed. Refresh the kitchen display before trying again.', 409);",
    "              order.status = 'preparing';",
    "              delete order.servingStaff;",
    "              order.history.push({ status: 'preparing', at: new Date().toISOString(), reason: 'Ready undone', undoReadyAt: input.readyAt });",
    "            } else if (task === 'flag-kitchen') {"
  ].join('\n')),
  /placeOrder\(\s*current\s*,\s*\{/,
  'placeOrder(current, { orderNote: input.orderNote,');

const nextOrders = change(change(orders,
  /(export function placeOrder\(\s*state\s*,\s*\{[\s\S]*?)(\}\s*\)\s*\{)/,
  (_match, fields, rest) => fields.trimEnd().replace(/,$/, '') + ', orderNote ' + rest),
  /([ \t]*)state\.orders\.(?:push|unshift)\(order\);/,
  (line, indent) => indent + 'const note = clean(orderNote, 250);\n' + indent + 'if (note) order.orderNote = note;\n' + line);

await Promise.all([writeFile(apiFile, nextApi), writeFile(orderFile, nextOrders)]);
