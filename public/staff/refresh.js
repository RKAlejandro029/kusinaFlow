// Live staff snapshots, connection feedback and post-save refresh.
// Polling and writes share this path so stale responses cannot overwrite newer data.
export function createStaffRefresh(getContext) {
  let refreshId = 0;
  let viewIsStale = false;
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
  async function refresh(manual = false) {
    const { api, live, updateSync, updateClock, denied, active, data, playNewOrderSound, notify, updateStaffContext, dialog, showServiceTable, content, reportBranch, render } = getContext();
    // Ignore a slower response when a newer refresh has already started.
    const id = ++refreshId;
    const next = await api('staff');
    if (id !== refreshId || navigator.onLine === false) return;
    getContext().lastSyncedAt = Date.now();
    updateSync();
    const connection = document.querySelector('#staff-connection');
    connection.hidden = true;
    connection.textContent = '';
    live.hidden = denied || !['Service', 'Kitchen'].includes(active);
    updateClock();
    if (next.role !== data.role) { location.reload(); return; }
    if (['Kitchen', 'Service'].includes(active) && !denied) {
      const incoming = active === 'Kitchen'
        ? order => order.kitchenReleased && order.status === 'received'
        : order => order.payment.method === 'cash' && order.payment.status === 'pending' && order.status === 'received';
      const previous = new Set(data.orders.filter(incoming).map(order => order.id));
      const arrivals = next.orders.filter(order => incoming(order) && !previous.has(order.id));
      if (arrivals.length) {
        if (active === 'Kitchen') playNewOrderSound();
        const label = active === 'Kitchen' ? 'kitchen order' : 'cash order';
        notify(arrivals.length === 1 ? 'New ' + label + ' for Table ' + arrivals[0].tableName : arrivals.length + ' new ' + label + 's');
      }
    }
    if (active === 'Service' && !denied) {
      const previouslyReady = new Set(data.orders.filter(order => order.status === 'ready').map(order => order.id));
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
    if (changed && dialog.open && dialog.dataset.serviceTable && !dialog.querySelector('button:disabled')) {
      const scroll = dialog.scrollTop;
      showServiceTable(dialog.dataset.serviceTable);
      dialog.scrollTop = scroll;
      if (taskFocus) [...dialog.querySelectorAll('[data-task]')].find(button => button.dataset.task === taskFocus.task && button.dataset.id === taskFocus.id && button.dataset.status === taskFocus.status)?.focus({ preventScroll: true });
    }
    if (manual || (!denied && (viewIsStale || active === 'Kitchen') && !dialog.open
      && (active === 'Service' || active === 'Kitchen' && !document.activeElement?.matches('select,input,textarea') || focusedTable || (!content.contains(document.activeElement) && !reportBranch?.contains(document.activeElement))))) {
      render();
      if (focusedTable) content.querySelector('[data-service-table="' + CSS.escape(focusedTable) + '"]')?.focus({ preventScroll: true });
      else if (taskFocus) [...content.querySelectorAll('[data-task]')].find(button => button.dataset.task === taskFocus.task && button.dataset.id === taskFocus.id && button.dataset.status === taskFocus.status)?.focus({ preventScroll: true });
      viewIsStale = false;
    }
  }
  async function send(task, input) {
    const { api, notify } = getContext();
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
