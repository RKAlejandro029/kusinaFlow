import { readFile, writeFile } from 'node:fs/promises';

const apiFile = new URL('../server/api.mjs', import.meta.url);
let api = await readFile(apiFile, 'utf8');

function edit(anchor, replacement) {
  const updated = api.replace(anchor, replacement);
  if (updated === api) throw new Error('Serving handoff source did not match ' + anchor);
  api = updated;
}

edit("'claim-serving', 'undo-ready'", "'claim-serving', 'release-serving', 'reassign-serving', 'undo-ready'");
edit(/delete view\.servingStaff;/, 'delete view.servingStaff;\n  delete view.servingVersion;');
edit(
  'servingAssignment: assignmentView(order.servingStaff, user.id)',
  "servingAssignment: assignmentView(order.servingStaff, user.id), servingVersion: order.servingVersion ?? 0,\n          servingAssignee: state.employees.find(employee => employee.id === order.servingStaff)?.name || ''"
);
edit(
  /(\s*)order\.servingStaff = user\.id;/,
  '$1order.servingStaff = user.id;$1order.servingVersion = (order.servingVersion ?? 0) + 1;'
);
edit(
  'delete order.servingStaff;',
  'delete order.servingStaff;\n              order.servingVersion = (order.servingVersion ?? 0) + 1;'
);
edit(
  "} else if (task === 'claim-serving') {",
  [
    "} else if (task === 'release-serving' || task === 'reassign-serving') {",
    "              const releasing = task === 'release-serving';",
    "              requireThat(releasing ? role === 'service' : role === 'admin', 'You cannot change this serving assignment.', 403);",
    "              requireThat(order.status === 'ready', 'Only ready orders can be reassigned.', 409);",
    "              const version = order.servingVersion ?? 0;",
    "              requireThat(String(input.servingVersion) === String(version), 'The serving assignment changed. Refresh and try again.', 409);",
    "              if (releasing) requireThat(order.servingStaff === user.id, 'Only the assigned waiter can release this claim.', 403);",
    "              const employee = !releasing && input.employee",
    "                ? state.employees.find(row => row.role === 'service' && employeeKey(slug, row.id) === input.employee) : null;",
    "              if (!releasing && input.employee) requireThat(employee, 'Choose an active Service employee.', 400);",
    "              if (employee?.id === order.servingStaff) return { ok: true };",
    "              if (employee) order.servingStaff = employee.id;",
    "              else delete order.servingStaff;",
    "              order.servingVersion = version + 1;",
    "            } else if (task === 'claim-serving') {"
  ].join('\n')
);
await writeFile(apiFile, api);
