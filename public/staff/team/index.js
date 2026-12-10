// Staff account list and role labels; account edits are built by forms.js.
import { esc } from '../../shared/formatting.js';

export function createTeamPage(getContext) {
  // List staff identity, role and available account controls from the authorized
  // snapshot. Buttons open employee/password forms; server account handlers apply
  // permissions and credentials. Never include a stored password in list markup.
  function team() {
    const { toolbar, edit, table, data } = getContext();
    return toolbar('Staff accounts', edit('employee', '', 'Assign staff role'))
      + table(['Email or user ID', 'Role', 'Action'], data.employees.map(row => [esc(row.loginId || row.name || 'Existing account'), esc(row.role),
        '<div class="actions">' + edit('employee', row.key, 'Edit role')
        + (row.role !== 'revoked' && row.loginId && !row.loginId.includes('@') ? edit('employee-password', row.key, 'Reset password') : '')
        + '</div>']), 'No employees have been assigned roles.');
  }
  return { team };
}
