// Customer assistance options; disables duplicate requests until the previous request is resolved.

export function createAssistance(getContext) {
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
