const updateEvent = 'kusinaflow:data-changed';
const channelName = 'kusinaflow-updates';

// Signals contain no order or account data. Other devices still use polling.
export function publishUpdate() {
  window.dispatchEvent(new Event(updateEvent));
  try {
    if (typeof BroadcastChannel === 'function') {
      const channel = new BroadcastChannel(channelName);
      channel.postMessage('changed');
      channel.close();
    }
  } catch { /* Polling continues when browser messaging is restricted. */ }
}

// Schedule visible-page refreshes every 1.5 seconds, plus wake-ups after writes,
// reconnection and returning to the tab. Only one refresh runs at a time; coalesce
// extra wake-ups into one follow-up instead of launching overlapping requests.
// Return dispose() for callers that unmount a page; it releases timers/listeners.
export function keepViewSynced(refresh, showProblem, env = globalThis) {
  const { window, document, navigator } = env;
  let pending = false, queued = false, stopped = false, failures = 0, timer;
  const interval = 1500;
  let channel;
  try { channel = typeof env.BroadcastChannel === 'function' ? new env.BroadcastChannel(channelName) : null; } catch { /* Polling is the fallback. */ }
  const offline = () => showProblem('Offline · This view is out of date.');
  // Use exponential backoff after failures, capped at 15 seconds. This avoids
  // hammering an unavailable server while still recovering automatically.
  function schedule() {
    window.clearTimeout(timer);
    if (!stopped) timer = window.setTimeout(() => void check(), Math.min(15000, interval * 2 ** failures));
  }
  async function check(immediate = false) {
    if (stopped) return;
    // Hidden tabs and offline browsers do not fetch stale operational data over
    // and over. Keep the schedule alive so visibility/online wake-ups can resume.
    if (document.hidden) { schedule(); return; }
    if (navigator.onLine === false) { offline(); schedule(); return; }
    // An update is already running. Wait for it instead of starting another
    // one on top; remember an urgent wake-up so it can run immediately afterward.
    if (pending) { queued ||= immediate; return; }
    window.clearTimeout(timer);
    pending = true;
    try {
      // Let the page fetch and display the latest restaurant information. A
      // success resets the failure count so updates return to their normal speed.
      await refresh();
      failures = 0;
    // refresh() rejects for API or rendering failures. Pass the failure to the
    // page-specific connection handler, then back off. Do not claim a successful sync.
    } catch (error) {
      failures = Math.min(4, failures + 1);
      showProblem('Connection lost · This view is out of date.', error);
    } finally {
      pending = false;
      if (queued && !failures) { queued = false; void check(); }
      else { queued = false; schedule(); }
    }
  }
  const wake = () => void check(true);
  const visible = () => { if (!document.hidden) wake(); };
  const pageshow = event => { if (event.persisted) wake(); };
  window.addEventListener('offline', offline);
  window.addEventListener('online', wake);
  window.addEventListener(updateEvent, wake);
  document.addEventListener('visibilitychange', visible);
  window.addEventListener('pageshow', pageshow);
  if (channel) channel.onmessage = wake;
  schedule();
  if (navigator.onLine === false) offline();
  return {
    check: wake,
    dispose() {
      stopped = true;
      window.clearTimeout(timer);
      channel?.close();
      window.removeEventListener('offline', offline);
      window.removeEventListener('online', wake);
      window.removeEventListener(updateEvent, wake);
      document.removeEventListener('visibilitychange', visible);
      window.removeEventListener('pageshow', pageshow);
    }
  };
}
