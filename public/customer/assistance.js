// Customer assistance options; disables duplicate requests until the previous request is resolved.

export function createAssistance(getContext) {
  // Present assistance choices permitted for this restaurant and visit. Mark
  // already-open request types unavailable to avoid duplicate waiter/water calls.
  // Buttons return to the controller, then the API creates the visit-bound request.
  function showAssistance() {
    const { modal, assistanceOptions, data } = getContext();

    modal('Request assistance', '<div class="setup-list">' + Object.entries(assistanceOptions).map(([kind, label]) => {
      const request = data.assistanceRequests?.find(row => row.kind === kind);
      return '<div class="line-total"><div><strong>' + label + '</strong>'
        + (request ? '<p class="muted">' + (request.resolved ? 'Resolved' : 'Staff notified') + '</p>' : '')
        + '</div><button type="button" class="button light" data-assistance-kind="' + kind + '" aria-label="Request ' + label.toLowerCase() + '"'
        + (request && !request.resolved ? ' disabled' : '') + '>Request</button></div>';
    }).join('') + '</div>');
  }

  return { showAssistance };
}
