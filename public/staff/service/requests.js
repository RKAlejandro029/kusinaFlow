// Assistance request buttons and ownership rules shown to the current staff member.

export function createServiceRequests(getContext) {
  // Return claim/resolve controls for an assistance request using its assignment
  // relative to the signed-in user. These buttons route through events.js to staff
  // API tasks; another employee’s ownership is enforced again on the server.
  function assistanceActions(entry) {
    const { data, command } = getContext();

    if (entry.assignment === 'claimed' && data.role !== 'admin') return '<span class="muted">Claimed by another staff member</span>';
    return '<div class="actions">' + (entry.assignment === 'available' ? command('claim-assistance', entry.id, 'Claim request') : '')
      + command('assist', entry.id, 'Resolve request') + '</div>';
  }

  return { assistanceActions };
}
