// One refresh path for polling and writes; always publish through state.data.
import { setCopy } from '../i18n.js';
import { api, keepViewSynced, notify, time } from '../app.js';

export function createStaffRefresh(
  state, slug,
  { content, dialog, live, clock, lastSync, soundButton, reportBranch },
  { render, updateStaffContext, playNewOrderSound }
) {
  const syncTime = new Intl.DateTimeFormat('en-PH', {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'Asia/Manila'
  });
  let lastSyncedAt = Date.now();

  let refreshId = 0;
  let viewIsStale = false;

  function updateSync() {
    lastSync.hidden = state.denied || !['Service', 'Kitchen'].includes(state.active);
    lastSync.textContent = 'Last synced · ' + syncTime.format(lastSyncedAt);
    soundButton.hidden = state.denied || state.active !== 'Kitchen';
  }

  const updateClock = () => {
    if (!clock.hidden) clock.textContent = time(Date.now());
  };

  function updateStatus() {
    updateClock();
    updateSync();
  }

  function showConnectionProblem(message) {
    const connection = document.querySelector('#staff-connection');
    live.hidden = true;
    if (connection.hidden || connection.textContent !== message) {
      connection.hidden = false;
      setCopy(connection, message);
    }
  }

  async function refresh(manual = false) {
    // A slower, older response must not overwrite a newer one.
    const id = ++refreshId;
    const next = await api('staff');
    if (id !== refreshId || navigator.onLine === false) return;
    lastSyncedAt = Date.now();
    updateSync();
    const connection = document.querySelector('#staff-connection');
    connection.hidden = true;
    connection.textContent = '';
    live.hidden = state.denied || !['Service', 'Kitchen'].includes(state.active);
    updateClock();
    if (next.role !== state.data.role) {
      location.reload();

      return;
    }
    if (['Kitchen', 'Service'].includes(state.active) && !state.denied) {
      const incoming = state.active === 'Kitchen'
        ? order => order.kitchenReleased && order.status === 'received'
        : order => order.payment.method === 'cash' && order.payment.status === 'pending'
          && order.status === 'received';
      const previous = new Set(state.data.orders.filter(incoming).map(order => order.id));
      const arrivals = next.orders.filter(order => incoming(order) && !previous.has(order.id));
      if (arrivals.length) {
        if (state.active === 'Kitchen') playNewOrderSound();
        const label = state.active === 'Kitchen' ? 'kitchen order' : 'cash order';
        notify(
          arrivals.length === 1
            ? 'New ' + label + ' for Table ' + arrivals[0].tableName
            : arrivals.length + ' new ' + label + 's'
        );
      }
    }
    if (state.active === 'Service' && !state.denied) {
      const previouslyReady = new Set(state.data.orders.filter(order =>
        order.status === 'ready').map(order => order.id));
      const recalled = next.orders.filter(order => previouslyReady.has(order.id)
        && order.status === 'preparing');
      if (recalled.length) notify(
        recalled.length === 1
          ? 'Table ' + recalled[0].tableName + ' is back in the kitchen.'
          : recalled.length + ' orders returned to the kitchen.'
      );
    }
    viewIsStale ||= JSON.stringify(next) !== JSON.stringify(state.data);
    // Publish even when focus or an open dialog defers the visible rerender.
    state.data = next;
    updateStaffContext();
    const focusedTable = document.activeElement?.dataset.serviceTable;
    if (manual || (!state.denied && (viewIsStale || state.active === 'Kitchen') && !dialog.open
      && (focusedTable || (!content.contains(document.activeElement)
        && !reportBranch?.contains(document.activeElement))))) {
      render();
      if (focusedTable) content.querySelector('[data-service-table="' + CSS.escape(focusedTable)
        + '"]')?.focus({ preventScroll: true });
      viewIsStale = false;
    }
  }

  async function send(task, input) {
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

  function start() {
    // keepViewSynced in app.js owns the existing 3500 ms timer and wake-up events.
    keepViewSynced(refresh, (message, error) => {
      if (error?.status === 401) {
        location.assign('/login?restaurant=' + slug + '&next=' + encodeURIComponent(location.pathname));
      } else {
        showConnectionProblem(message);
      }
    });
  }

  return { refresh, send, updateStatus, start };
}
