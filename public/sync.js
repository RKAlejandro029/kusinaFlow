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

export function keepViewSynced(refresh, showProblem, env = globalThis) {
  const { window, document, navigator } = env;
  let pending = false, queued = false, stopped = false, failures = 0, timer;
  const interval = 1500;
  let channel;
  try { channel = typeof env.BroadcastChannel === 'function' ? new env.BroadcastChannel(channelName) : null; } catch { /* Polling is the fallback. */ }
  const offline = () => showProblem('Offline · This view is out of date.');
  function schedule() {
    window.clearTimeout(timer);
    if (!stopped) timer = window.setTimeout(() => void check(), Math.min(15000, interval * 2 ** failures));
  }
  async function check(immediate = false) {
    if (stopped) return;
    if (document.hidden) { schedule(); return; }
    if (navigator.onLine === false) { offline(); schedule(); return; }
    if (pending) { queued ||= immediate; return; }
    window.clearTimeout(timer);
    pending = true;
    try {
      await refresh();
      failures = 0;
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
