// Live staff snapshots, connection feedback and post-save refresh.
// Polling and writes share this path so stale responses cannot overwrite newer data.
export function createStaffRefresh(getContext) {
  // Each read gets a monotonically increasing ID. A response can publish only
  // if its ID is still latest. viewIsStale tracks data waiting for a safe redraw.
  let refreshId = 0;
  let viewIsStale = false;
  // If a normal edit dialog delayed rendering, redraw when it closes so the
  // page catches up without destroying unsaved form input during the edit.
  getContext().dialog.addEventListener('close', () => {
    const { denied, render } = getContext();
    if (viewIsStale && !denied) { render(); viewIsStale = false; }
  });
  function showConnectionProblem(message) {
    const { live, setCopy } = getContext();
    const connection = document.querySelector('#staff-connection');
    live.hidden = true;
    if (connection.hidden || connection.textContent !== message) {
      connection.hidden = false;
      setCopy(connection, message);
    }
  }
  // Called by sync.js polling and by send() after writes. Fetch the authorized
  // snapshot, detect arrivals, publish data and update visible views where safe.
  // A rejection propagates to sync.js (connection notice) or send() (saved-but-stale).
  async function refresh(manual = false) {
    const { api, live, updateSync, updateClock, denied, active, data, playNewOrderSound, notify, updateStaffContext, dialog, showServiceTable, content, reportBranch, render } = getContext();
    // Ignore a slower response when a newer refresh has already started.
    const id = ++refreshId;
    // Ask the restaurant server what has changed since our last check. If
    // this fails, the caller shows a connection warning; it does not erase the
    // orders already visible on screen.
    const next = await api('staff');
    if (id !== refreshId || navigator.onLine === false) return;
    getContext().lastSyncedAt = Date.now();
    updateSync();
    const connection = document.querySelector('#staff-connection');
    connection.hidden = true;
    connection.textContent = '';
    live.hidden = denied || !['Service', 'Kitchen'].includes(active);
    updateClock();
    // A changed role can invalidate the entire navigation/action set. Reload
    // instead of keeping a shell built for the old role.
    if (next.role !== data.role) { location.reload(); return; }
    // Compare old and new queues to notify only on arrivals, not on every poll.
    // Kitchen alerts use released orders; Service cash alerts use pending cash orders.
    if (['Kitchen', 'Service'].includes(active) && !denied) {
      const incoming = active === 'Kitchen'
        ? order => order.kitchenReleased && order.status === 'received'
        : order => order.payment.method === 'cash' && order.payment.status === 'pending' && order.status === 'received';
      const previous = new Set(data.orders.filter(incoming).map(order => order.id));
      // Find orders that were not in the previous waiting list. Alert staff
      // only for these new arrivals, so the same order does not trigger a notice
      // every time the page checks for updates.
      const arrivals = next.orders.filter(order => incoming(order) && !previous.has(order.id));
      if (arrivals.length) {
        if (active === 'Kitchen') playNewOrderSound();
        const label = active === 'Kitchen' ? 'kitchen order' : 'cash order';
        notify(arrivals.length === 1 ? 'New ' + label + ' for Table ' + arrivals[0].tableName : arrivals.length + ' new ' + label + 's');
      }
    }
    if (active === 'Service' && !denied) {
      const previouslyReady = new Set(data.orders.filter(order => order.status === 'ready').map(order => order.id));
      // Find food that Kitchen has just marked ready. Tell Service which table
      // is waiting for delivery, instead of making them inspect every table.
      const newlyReady = next.orders.filter(order => order.status === 'ready' && !previouslyReady.has(order.id));
      if (newlyReady.length) notify(newlyReady.length === 1 ? 'Food is ready for Table ' + newlyReady[0].tableName + '.' : newlyReady.length + ' orders are ready to serve.');
      const recalled = next.orders.filter(order => previouslyReady.has(order.id) && order.status === 'preparing');
      if (recalled.length) notify(recalled.length === 1 ? 'Table ' + recalled[0].tableName + ' is back in the kitchen.' : recalled.length + ' orders returned to the kitchen.');
    }
    const changed = JSON.stringify(next) !== JSON.stringify(data);
    viewIsStale ||= changed;
    // Publish data even while a modal or focused input postpones visible rendering.
    getContext().data = next;
    updateStaffContext();
    const focusedTable = document.activeElement?.dataset.serviceTable;
    const focusedAction = document.activeElement?.closest('[data-task]');
    const taskFocus = focusedAction ? { ...focusedAction.dataset } : null;
    // Table details are live operational data, so refresh them even while open.
    // Preserve scroll position and the focused task. Ordinary edit forms are left alone
    // to avoid overwriting unsaved staff input.
    if (changed && dialog.open && dialog.dataset.serviceTable && !dialog.querySelector('button:disabled')) {
      const scroll = dialog.scrollTop;
      showServiceTable(dialog.dataset.serviceTable);
      dialog.scrollTop = scroll;
      if (taskFocus) [...dialog.querySelectorAll('[data-task]')].find(button => button.dataset.task === taskFocus.task && button.dataset.id === taskFocus.id && button.dataset.status === taskFocus.status)?.focus({ preventScroll: true });
    }
    // Manual post-save reads redraw immediately. Background reads redraw only
    // where this will not interrupt an active filter/edit; preserve table/task focus
    // so keyboard users can continue after the DOM changes.
    if (manual || (!denied && (viewIsStale || active === 'Kitchen') && !dialog.open
      && (active === 'Service' || active === 'Kitchen' && !document.activeElement?.matches('select,input,textarea') || focusedTable || (!content.contains(document.activeElement) && !reportBranch?.contains(document.activeElement))))) {
      render();
      if (focusedTable) content.querySelector('[data-service-table="' + CSS.escape(focusedTable) + '"]')?.focus({ preventScroll: true });
      else if (taskFocus) [...content.querySelectorAll('[data-task]')].find(button => button.dataset.task === taskFocus.task && button.dataset.id === taskFocus.id && button.dataset.status === taskFocus.status)?.focus({ preventScroll: true });
      viewIsStale = false;
    }
  }
  // Write to /api/staff/<task>, then read back canonical server state. A failed
  // write throws to events.js. If only the read fails, report Saved/Reconnecting
  // and return false: retrying the write could repeat an already completed action.
  async function send(task, input) {
    const { api, notify } = getContext();
    // Send the requested change to the restaurant first. If it is refused or
    // the request fails, stop here and let the button/form handler explain it.
    // Do not tell staff that their change was saved before this succeeds.
    await api('staff/' + task, input, 'POST');
    try {
      await refresh(true);
      notify('Saved.');
      return true;
    } catch {
      showConnectionProblem('Saved. Reconnecting to update this view.');
      return false;
    }
  }

  return { refresh, send, showConnectionProblem };
}
