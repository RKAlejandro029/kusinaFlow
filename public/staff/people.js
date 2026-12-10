// Staff role and password editors and the account listing.
import { esc } from '../app.js';
import { edit, field, select, table, toolbar } from './ui.js';

export function createPeople(state, { form, showModal }) {
  function people() {
    return toolbar('Staff accounts', edit('employee', '', 'Assign staff role'))
      + table(
        ['Email or user ID', 'Role', 'Action'],
        state.data.employees.map(row => [
          esc(row.loginId || row.name || 'Existing account'),
          esc(row.role),
          '<div class="actions">' + edit('employee', row.key, 'Edit role')
          + (row.role !== 'revoked' && row.loginId && !row.loginId.includes('@')
            ? edit('employee-password', row.key, 'Reset password')
            : '')
          + '</div>'
        ]),
        'No employees have been assigned roles.'
      );
  }

  function editForm(type, id) {
    if (type === 'employee') {
      const row = state.data.employees.find(r => r.key === id);
      const roles = [['service', 'Service'], ['kitchen', 'Kitchen'], ['admin', 'Admin']];
      if (row) roles.push(['revoked', 'Revoke access']);
      const fields = row
        ? '<p>' + esc(row.loginId || row.name || 'Existing account') + '</p>'
        : field(
          'loginId',
          'Email or user ID',
          '',
          'required maxlength="254" autocapitalize="none" spellcheck="false" aria-describedby="staff-login-help"'
        )
        + '<p class="muted" id="staff-login-help">Use a staff email address or choose a new ID such as kitchen-01.</p>'
        + field(
          'password',
          'Password',
          '',
          'type="password" autocomplete="new-password" minlength="10" maxlength="128" aria-describedby="staff-password-help"'
        )
        + '<p class="muted" id="staff-password-help">Use at least 10 characters for a new account. Leave blank when assigning a role to an existing account.</p>';
      form(
        type,
        row ? 'Edit staff role' : 'Assign staff role',
        fields + select('role', 'Role', roles, row?.role),
        id
      );
    }
    if (type === 'employee-password') {
      const row = state.data.employees.find(r => r.key === id);
      if (!row) return;
      showModal(
        'Reset staff password',
        '<p>Set a new password for <strong>' + esc(row.loginId) + '</strong>.</p>'
        + '<form data-form="employee-password" data-id="' + esc(id) + '">'
        + field(
          'password',
          'New password',
          '',
          'type="password" autocomplete="new-password" minlength="10" maxlength="128" required aria-describedby="staff-reset-help"'
        )
        + '<p class="muted" id="staff-reset-help">Use at least 10 characters. Share the new password privately with the staff member.</p>'
        + '<button class="button">Save new password</button><p class="feedback" role="status"></p></form>'
      );
    }
  }

  return { render: people, editForm };
}
