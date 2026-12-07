import { setCopy, ui } from './i18n.js';
import { api, badge, currency, esc, icon, keepViewSynced, labels, notify, qrURL, root, shell, time } from './app.js';
import { buildSalesReport, drawSalesTrend, salesDashboard, sampleSales } from './sales.js';

const sections = {
  admin: ['Overview', 'Orders', 'Kitchen', 'Service', 'Menu', 'Tables', 'People', 'Payments', 'Analytics', 'Promotions', 'Settings'],
  kitchen: ['Kitchen', 'Orders'], service: ['Service', 'Orders']
};
const views = {
  Overview: ['Overview', 'Admin dashboard', 'Set up your restaurant and check what needs attention.'],
  Orders: ['All orders', 'All orders', 'Find orders by table, date, payment, or preparation status.'],
  Kitchen: ['Kitchen', 'Kitchen order queue', 'Prepare paid orders and pay-after orders accepted by Service.'],
  Service: ['Service', 'Service desk', 'Handle bill requests, collect cash, and serve ready orders.'],
  Analytics: ['Sales', 'Sales dashboard'],
  Settings: ['Settings', 'Admin configuration']
};
const adminGroups = [
  ['Live', [['Overview', 'Today', 'M12 2v2m0 16v2M2 12h2m16 0h2M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z'], ['Kitchen', 'Kitchen', 'M12 3c2 4-2 5 1 8l2-3c2 3 3 4 3 7a6 6 0 0 1-12 0c0-4 4-6 6-12Z'], ['Service', 'Floor', 'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z'], ['Orders', 'Orders', 'M5 3h14v18l-4-2-3 2-3-2-4 2zM8 8h8m-8 4h8']]],
  ['Manage', [['Menu', 'Menu', 'M4 4h14v16H4zM8 8h6m-6 4h6'], ['Tables', 'Tables & QR', 'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h3v3h-3zm4 4h3v3h-3z'], ['People', 'Team', 'M15 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM3 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2'], ['Promotions', 'Promos', 'M3 3h8l10 10-8 8L3 11zM7 7h.01']]],
  ['Reports', [['Analytics', 'Insights', 'M3 20h18M4 15l5-5 4 3 7-8m-5 0h5v5'], ['Payments', 'Payments', 'M3 5h18v14H3zm0 5h18m-14 5h3']]],
  ['System', [['Settings', 'Settings', 'M3 6h6m4 0h8M3 12h11m4 0h3M3 18h3m4 0h11M9 4v4m5 2v4M6 16v4']]]
];
const adminIcon = path => '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' + path + '"/></svg>';
const roleNames = { admin: 'Admin', kitchen: 'Kitchen', service: 'Service' };
const assistanceLabel = kind => ({ waiter: 'Call waiter', water: 'Drinking water', utensils: 'Extra utensils', napkins: 'Napkins', table: 'Table assistance' })[kind] || 'Call waiter';
const orderSteps = {
  received: [['preparing', 'Start preparing', 'admin kitchen'], ['rejected', 'Reject order', 'admin kitchen service'], ['cancelled', 'Cancel order', 'admin']],
  confirmed: [['preparing', 'Start preparing', 'admin kitchen'], ['cancelled', 'Cancel order', 'admin']],
  preparing: [['ready', 'Mark ready', 'admin kitchen']],
  ready: [['served', 'Mark served', 'admin service']],
  served: [['completed', 'Complete order', 'admin service']]
};
const field = (name, title, value = '', attrs = '') => '<label>' + ui(title) + '<input name="' + name + '" value="' + esc(value) + '" ' + attrs + '></label>';
const area = (name, title, value = '') => '<label>' + ui(title) + '<textarea name="' + name + '" rows="3">' + esc(value) + '</textarea></label>';
const check = (name, title, enabled) => '<label class="check"><input type="checkbox" name="' + name + '"' + (enabled ? ' checked' : '') + '>' + ui(title) + '</label>';
const select = (name, title, options, chosen) => '<label>' + ui(title) + '<select name="' + name + '" aria-label="' + esc(title) + '" required>' + options.map(([value, label]) =>
  '<option value="' + esc(value) + '"' + (value === chosen ? ' selected' : '') + '>' + esc(label) + '</option>').join('') + '</select></label>';
const empty = copy => '<p class="empty">' + ui(copy) + '</p>';
const edit = (type, id, title = 'Edit') => '<button class="button light small" data-edit="' + type + '" data-id="' + esc(id) + '">' + ui(title) + '</button>';
const command = (task, id, title, extra = '') => '<button class="button light small" data-task="' + task + '" data-id="' + esc(id) + '" ' + extra + '>' + ui(title) + '</button>';

function table(head, rows, fallback) {
  return rows.length ? '<div class="table-scroll"><table role="table"><thead role="rowgroup"><tr role="row">' + head.map(label => '<th scope="col" role="columnheader">' + ui(label) + '</th>').join('') + '</tr></thead><tbody role="rowgroup">'
    + rows.map(cells => '<tr role="row">' + cells.map((cell, i) => '<td role="cell"><span class="cell-label" aria-hidden="true">' + ui(head[i]) + '</span><div>' + cell + '</div></td>').join('') + '</tr>').join('') + '</tbody></table></div>' : empty(fallback);
}

async function asDataURL(file) {
  if (!file?.size) return '';
  if (file.size > 150 * 1024) throw new Error('Choose a photo under 150 KB.');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read the image.'));
    reader.readAsDataURL(file);
  });
}

export async function staffPage(slug, view) {
  let data = await api('staff');
  const allowed = sections[data.role];
  const isAdmin = data.role === 'admin';
  const basePath = '/staff/' + slug;
  const titleOf = name => isAdmin && name === 'Analytics' ? 'Insights' : data.role === 'kitchen' && name === 'Orders' ? 'Kitchen orders' : views[name]?.[1] || name;
  const summaryOf = name => data.role === 'kitchen' && name === 'Orders' ? 'Look up tickets released to the kitchen.' : views[name]?.[2] || '';
  const resolveView = key => data.role === 'service' && ['tables', 'orders'].includes(key) ? 'Service' : allowed.find(name => name.toLowerCase() === key);
  let denied = Boolean(view && !resolveView(view));
  let active = resolveView(view) || allowed[0];
  const salesSelection = { days: 7, branch: '', search: '', status: '' };
  let salesSample;
  let kitchenStation = '';
  const stationFor = line => line.prepStation || 'General';
  function menuFromUrl(url) {
    const id = url.searchParams.get('menu');
    return data.menus?.some(menu => menu.id === id) ? id : 'default';
  }
  let selectedMenu = menuFromUrl(new URL(location.href));
  let salesObserver;
  document.addEventListener('kusinaflow:theme', () => {
    const canvas = document.querySelector('#sales-trend');
    if (canvas) {
      const source = salesSelection.sample ? salesSample : data;
      drawSalesTrend(canvas, [...buildSalesReport(source.orders, salesSelection).daily.values()]);
    }
  });
  let orderSearch = '', orderStatus = '', orderPayment = '', orderDate = '';
  const serviceDay = value => new Date(new Date(value).getTime() + 8 * 3600000).toISOString().slice(0, 10);
  const serviceDate = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', timeZone: 'Asia/Manila' });
  const roleName = roleNames[data.role];
  const groups = adminGroups.map(([label, links]) => [label, links.filter(([name]) => allowed.includes(name))]).filter(([, links]) => links.length);
  const sectionLabel = (name, label) => !isAdmin && name === 'Tables' ? 'Tables' : label;
  const sidebar = '<aside class="staff-rail"><div class="staff-console-brand"><a class="brand" aria-label="KusinaFlow" href="' + basePath + '"><img src="/logo.svg" width="48" height="48" alt=""><span>Kusina<b>Flow</b></span></a>'
    + (data.role === 'service' ? '' : '<button class="rail-toggle" type="button" aria-label="Collapse sidebar" title="Collapse sidebar" aria-expanded="true">' + adminIcon('M14 6l-6 6 6 6') + '</button>') + '</div>'
    + '<div class="staff-context"><strong id="staff-context-name">' + esc(data.name) + '</strong><div id="staff-report-branch"></div></div>'
    + '<details id="staff-console-navigation"><summary><span data-copy="Staff navigation">Staff navigation</span></summary><nav aria-label="' + roleName + ' sections">' + groups.map(([label, links]) =>
      '<div class="staff-console-group"><p>' + ui(label) + '</p>' + links.map(([name, title, path]) => '<a href="' + basePath + '/' + name.toLowerCase()
        + '" data-staff-section="' + name + '" title="' + esc(sectionLabel(name, title)) + '" aria-label="' + esc(sectionLabel(name, title)) + '">' + adminIcon(path) + '<span class="staff-nav-label">' + ui(sectionLabel(name, title)) + '</span><span class="staff-nav-count" hidden></span></a>').join('') + '</div>').join('')
    + '</nav></details>'
    + '<div class="staff-account"><span class="staff-avatar" aria-hidden="true">' + roleName[0] + '</span><strong>' + roleName
    + '</strong><div class="staff-account-actions"><button type="button" class="button light small" data-logout aria-label="Sign out" data-copy-aria-label="Sign out" title="Sign out" data-copy-title="Sign out">'
    + adminIcon('M10 4h9v16h-9M4 12h11m-4-4 4 4-4 4') + '</button></div></div></aside>';
  shell('<main class="wrap staff staff-console" data-role="' + esc(data.role) + '">' + sidebar
    + '<div class="staff-workspace"><section class="board-title"><div><p class="staff-location" id="staff-restaurant"></p><h1 id="staff-heading" tabindex="-1"></h1><p id="staff-view-summary" class="muted"></p></div>'
    + '<div class="staff-meta"><span id="staff-live" class="live-status" hidden><span data-copy="Live">Live</span></span><span id="staff-clock" hidden></span><span id="staff-last-sync" class="staff-location" hidden></span><button class="button light small" type="button" id="kitchen-sound" data-sound aria-pressed="false" hidden><span data-copy="Kitchen sounds">Kitchen sounds</span></button></div></section>'
    + '<p class="connection-notice" id="staff-connection" role="status" hidden></p>'
    + '<section id="staff-content"></section></div><dialog id="staff-dialog" aria-labelledby="staff-dialog-title"></dialog></main>');
  const staffNavigation = document.querySelector('#staff-console-navigation');
  if (data.role === 'service') staffNavigation.hidden = true;
  const desktopStaff = matchMedia('(min-width: 64rem)');
  const consoleRoot = root.querySelector('.staff-console');
  const railToggle = root.querySelector('.rail-toggle');
  consoleRoot.dataset.sidebarMotion = 'on';
  let railCollapsed = false;
  let railAnimations = [];
  try { railCollapsed = localStorage.getItem('kusinaflow-rail-collapsed') === 'true'; } catch { /* Storage may be blocked. */ }
  const syncRail = () => {
    const collapsed = railCollapsed && desktopStaff.matches && data.role !== 'service';
    consoleRoot.classList.toggle('rail-collapsed', collapsed);
    if (railToggle) {
      railToggle.setAttribute('aria-expanded', String(!collapsed));
      railToggle.setAttribute('aria-label', collapsed ? 'Expand sidebar' : 'Collapse sidebar');
      railToggle.title = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
    }
  };
  railToggle?.addEventListener('click', () => {
    railAnimations.forEach(animation => animation.cancel());
    railAnimations = [];
    railCollapsed = !railCollapsed;
    try { localStorage.setItem('kusinaflow-rail-collapsed', String(railCollapsed)); } catch { /* Keep the session preference. */ }
    syncRail();
    if (desktopStaff.matches) {
      const opening = !railCollapsed;
      const easing = 'cubic-bezier(.16,1,.3,1)';
      const links = [...staffNavigation.querySelectorAll('[data-staff-section]')];
      links.forEach((link, index) => {
        const delay = opening ? Math.min(index * 18, 144) : 0;
        railAnimations.push(link.animate([
          { transform: opening ? 'translateX(-18px)' : 'translateX(0)', opacity: opening ? 0 : 1 },
          { transform: 'translate(0,0)', opacity: 1 }
        ], { duration: opening ? 360 : 180, delay, easing, fill: 'backwards' }));
        const icon = link.querySelector('svg');
        if (icon) railAnimations.push(icon.animate([
            { transform: opening ? 'rotate(-360deg)' : 'rotate(0deg)' },
          { transform: opening ? 'rotate(0deg) scale(1)' : 'rotate(360deg) scale(1)' }
        ], { duration: opening ? 1300 : 1100, delay, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'backwards' }));
      });
      railAnimations.push(railToggle.querySelector('svg').animate([
        { transform: opening ? 'rotate(180deg)' : 'rotate(0deg)' },
        { transform: opening ? 'rotate(720deg)' : 'rotate(540deg)' }
      ], { duration: 1300, easing: 'cubic-bezier(.45,0,.2,1)' }));
    }
  });
  desktopStaff.addEventListener('change', syncRail);
  syncRail();
  const reportBranch = document.querySelector('#staff-report-branch');
  root.classList.add('staff-console-root');
  const theme = root.querySelector('.top [data-theme-toggle]');
  const language = root.querySelector('.top .language-control');
  if (theme && language) root.querySelector('.staff-account-actions').prepend(language, theme);
  const syncNavigation = () => { staffNavigation.open = desktopStaff.matches; };
  desktopStaff.addEventListener('change', syncNavigation);
  syncNavigation();
  reportBranch.addEventListener('change', event => {
    if (event.target.id !== 'sales-branch') return;
    salesSelection.branch = event.target.value;
    renderSales('sales-branch');
  });
  const content = document.querySelector('#staff-content');
  const dialog = document.querySelector('#staff-dialog');
  const heading = document.querySelector('#staff-heading');
  const summary = document.querySelector('#staff-view-summary');
  const navLinks = document.querySelectorAll('[data-staff-section]');
  const live = document.querySelector('#staff-live');
  const clock = document.querySelector('#staff-clock');
  const lastSync = document.querySelector('#staff-last-sync');
  const soundButton = document.querySelector('#kitchen-sound');
  const syncTime = new Intl.DateTimeFormat('en-PH', { hour: 'numeric', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Manila' });
  let lastSyncedAt = Date.now();
  let audio;
  let soundEnabled = false;
  function updateSync() {
    lastSync.hidden = denied || !['Service', 'Kitchen'].includes(active);
    lastSync.textContent = 'Last synced · ' + syncTime.format(lastSyncedAt);
    soundButton.hidden = denied || active !== 'Kitchen';
  }
  function playNewOrderSound() {
    if (!soundEnabled || audio?.state !== 'running') return;
    const oscillator = audio.createOscillator();
    const volume = audio.createGain();
    const now = audio.currentTime;
    oscillator.frequency.value = 700;
    volume.gain.setValueAtTime(0.055, now);
    volume.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    oscillator.connect(volume).connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.23);
  }
  async function toggleKitchenSound() {
    if (soundEnabled) {
      soundEnabled = false;
    } else {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return notify('Sound is unavailable on this device.', true);
      audio ??= new Audio();
      await audio.resume();
      soundEnabled = audio.state === 'running';
    }
    soundButton.setAttribute('aria-pressed', String(soundEnabled));
    notify(soundEnabled ? 'Kitchen sounds on.' : 'Kitchen sounds off.');
    if (soundEnabled) playNewOrderSound();
  }
  const updateClock = () => { if (!clock.hidden) clock.textContent = time(Date.now()); };
  function updateStaffContext() {
    document.querySelector('#staff-context-name').textContent = data.name;
    const kitchenCount = data.orders.filter(order => order.kitchenReleased && order.status === 'received').length;
    const serviceCount = data.orders.filter(order => order.awaitingServiceApproval || order.status === 'ready').length + data.assistance.length;
    for (const [section, count] of [['Kitchen', kitchenCount], ['Service', serviceCount]]) {
      const marker = staffNavigation.querySelector('[data-staff-section="' + section + '"] .staff-nav-count');
      if (!marker) continue;
      marker.hidden = !count;
      marker.textContent = String(count);
    }
  }
  function updateHeading() {
    const title = denied ? 'Staff access' : titleOf(active);
    document.title = title + ' | KusinaFlow';
    document.querySelector('#staff-restaurant').textContent = data.name + (data.demo ? ' · Demo restaurant' : '');
    setCopy(heading, title);
    if (isAdmin) {
      const workspace = content.closest('.staff-workspace');
      workspace.classList.toggle('admin-insights', !denied && active === 'Analytics');
      if (denied || active !== 'Analytics') reportBranch.replaceChildren();
    }
    updateStaffContext();
    setCopy(summary, denied ? '' : summaryOf(active));
    summary.hidden = !summary.textContent;
    live.hidden = denied || !['Service', 'Kitchen'].includes(active) || !document.querySelector('#staff-connection').hidden;
    clock.hidden = denied || active !== 'Kitchen';
    updateClock();
    updateSync();
    for (const link of navLinks) {
      if (!denied && link.dataset.staffSection === active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  }
  function staffDestination(url) {
    if (url.origin !== location.origin || url.hash) return null;
    const path = url.pathname.replace(/\/$/, '');
    if (path === '/kitchen' && data.role !== 'service') return { view: 'kitchen' };
    if (path === '/admin/sales' && data.role === 'admin') return { view: 'analytics' };
    if (path === basePath) return {};
    if (!path.startsWith(basePath + '/')) return null;
    const section = path.slice(basePath.length + 1);
    return /^[a-z-]+$/.test(section) ? { view: section } : null;
  }
  function navigateStaff(url, target, push) {
    if (push && url.href !== location.href) history.pushState(null, '', url);
    denied = Boolean(target.view && !resolveView(target.view));
    active = resolveView(target.view) || allowed[0];
    if (active === 'Menu') selectedMenu = menuFromUrl(url);
    if (dialog.open) dialog.close();
    salesObserver?.disconnect();
    content.replaceChildren();
    if (!desktopStaff.matches) staffNavigation.open = false;
    updateHeading();
    render();
    heading.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  window.addEventListener('popstate', () => {
    const url = new URL(location.href);
    const target = staffDestination(url);
    if (target) navigateStaff(url, target, false);
  });
  root.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
      || link.hasAttribute('download') || link.target && link.target !== '_self') return;
    const url = new URL(link.href);
    const target = staffDestination(url);
    if (!target) return;
    event.preventDefault();
    if (url.href !== location.href) navigateStaff(url, target, true);
  });
  const branch = id => data.branches.find(row => row.id === id)?.name || id;
  const menuItem = id => data.menu.find(row => row.id === id);
  const guestUrl = code => location.origin + '/r/' + slug + '/' + code;

  function showModal(title, body) {
    delete dialog.dataset.serviceTable;
    dialog.innerHTML = '<div class="modal-head"><h2 id="staff-dialog-title" tabindex="-1">' + ui(title) + '</h2><button class="button light close" aria-label="Close dialog" data-copy-aria-label="Close dialog" data-close>×</button></div>' + body;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector("h2").focus();
  }
  function form(type, title, input, id = '') {
    showModal(title, '<form data-form="' + type + '" data-id="' + esc(id) + '">' + input
      + (type === 'settings' || type === 'menu-item' ? '<aside class="configuration-preview"><strong>Applies after saving</strong><p>New quotes use these values. Placed orders keep their recorded totals.</p>'
        + '<p id="configuration-preview"></p></aside>' : '')
      + '<button class="button">' + ({ 'table-ready': 'Clear table', 'flag-kitchen': 'Send issue', 'resolve-kitchen': 'Confirm resolution',
        'menu-item': 'Save dish', 'reassign-serving': 'Save assignment' }[type] || 'Save ' + type) + '</button><p class="feedback" role="status"></p></form>');
    const editor = dialog.querySelector('form');
    const preview = editor.querySelector('#configuration-preview');
    if (!preview) return;
    const update = () => {
      if (type === 'menu-item') {
        const price = editor.elements.price;
        preview.textContent = price.value && price.validity.valid ? 'New dish price: ' + currency(Math.round(Number(price.value) * 100)) : '';
      } else {
        const tax = editor.elements.taxBps;
        const service = editor.elements.serviceBps;
        const subtotal = 24500;
        preview.textContent = tax.validity.valid && service.validity.valid
          ? 'Example: ' + currency(subtotal) + ' subtotal → ' + currency(subtotal
            + Math.round(subtotal * Math.round(Number(tax.value) * 100) / 10000)
            + Math.round(subtotal * Math.round(Number(service.value) * 100) / 10000)) + ' total.'
          : '';
      }
    };
    editor.addEventListener('input', update);
    update();
  }
  function toolbar(title, button = '') { return '<div class="section-head"><h2>' + ui(title) + '</h2>' + button + '</div>'; }

  function orderActions(order) {
    const availableStatuses = (orderSteps[order.status] || []).filter(([next, , roles]) => {
      if (!roles.split(' ').includes(data.role)) return false;
      if (order.kitchenIssue && !order.kitchenIssue.resolvedAt && ['ready', 'served', 'completed'].includes(next)) return false;
      if (active === 'Kitchen' && (['served', 'completed'].includes(next) || (next === 'ready' && kitchenStation))) return false;
      if (next === 'rejected' && data.role === 'service') return order.awaitingServiceApproval;
      if (next === 'rejected' && active === 'Service' && order.awaitingServiceApproval) return true;
      if (next === 'served' && data.role === 'service' && order.servingAssignment === 'claimed') return false;
      if (active === 'Service' && !['served', 'completed'].includes(next)) return false;
      if (['rejected', 'cancelled'].includes(next)) return order.payment.status !== 'paid' && !order.splits.some(share => share.paid);
      return next === 'completed' ? order.payment.status === 'paid' : order.kitchenReleased;
    });
    const extraStatuses = new Set(['cancelled', 'rejected']);
    const statusButtons = includeExtras => availableStatuses.filter(([next]) => extraStatuses.has(next) === includeExtras)
      .map(([next, title]) => command('status', order.id, title, 'data-status="' + next + '"')).join('');
    const approve = data.role !== 'kitchen' && active !== 'Kitchen' && order.awaitingServiceApproval
      ? command('approve-order', order.id, 'Accept and send to kitchen') : '';
    const canPay = data.role !== 'kitchen' && !order.awaitingServiceApproval && order.payment.method === 'cash' && !['paid', 'refunded'].includes(order.payment.status) && !['rejected', 'cancelled'].includes(order.status);
    const pay = canPay ? order.splits.length ? order.splits.filter(share => !share.paid).map(share =>
      command('payment', order.id, 'Cash received · ' + esc(share.name), 'data-share="' + esc(share.id) + '"')).join('') : command('payment', order.id, 'Record cash payment') : '';
    const refund = data.role === 'admin' && active === 'Payments' && order.payment.status === 'paid' && order.status === 'completed'
      ? command('refund', order.id, order.payment.method === 'cash' ? 'Record refund' : 'Simulate refund') : '';
    const claim = (data.role === 'service' || data.role === 'admin') && active !== 'Kitchen' && order.status === 'ready'
      && order.servingAssignment === 'available' ? command('claim-serving', order.id, 'Claim serving task') : '';
    const servingAction = active !== 'Kitchen' && order.status === 'ready'
      ? (data.role === 'admin' ? edit('reassign-serving', order.id, 'Reassign')
        : data.role === 'service' && order.servingAssignment === 'mine'
          ? command('release-serving', order.id, 'Release claim', 'data-serving-version="' + esc(order.servingVersion ?? 0) + '"') : '')
      : '';
    const issue = order.kitchenIssue && !order.kitchenIssue.resolvedAt;
    const issueAction = issue && data.role !== 'kitchen' && active !== 'Kitchen'
      ? edit('resolve-kitchen', order.id, 'Resolve issue')
      : !issue && active === 'Kitchen' ? edit('flag-kitchen', order.id, 'Flag issue') : '';
    const readyAt = order.history.findLast(row => row.status === 'ready')?.at;
    const undo = active === 'Kitchen' && ['kitchen', 'admin'].includes(data.role) && order.status === 'ready' && readyAt
      ? command('undo-ready', order.id, 'Undo Ready', 'data-ready-at="' + esc(readyAt) + '"') : '';
    const extraActions = statusButtons(true) + undo + servingAction;
    return '<div class="actions">' + approve + claim + statusButtons(false) + pay + refund + issueAction
      + (extraActions ? '<details class="ticket-more"><summary><span data-copy="More actions">More actions</span></summary><div class="actions">' + extraActions + '</div></details>' : '') + '</div>';
  }
  function ticket(order) {
    const prep = order.history.findLast(row => row.status === 'preparing');
    const ready = order.history.findLast(row => row.status === 'ready');
    const end = ready && prep && Date.parse(ready.at) >= Date.parse(prep.at) ? Date.parse(ready.at) : Date.now();
    const minutes = prep ? Math.max(0, Math.floor((end - Date.parse(prep.at)) / 60000)) : null;
    const delayed = order.status === 'preparing' && minutes >= data.targetMinutes;
    const waiting = order.status === 'received' && order.kitchenReleased
      ? Math.max(0, Math.floor((Date.now() - Date.parse(order.serviceApprovedAt || order.payment.paidAt || order.createdAt)) / 60000)) : null;
    const servingWait = order.status === 'ready' && ready ? Math.max(0, Math.floor((Date.now() - Date.parse(ready.at)) / 60000)) : null;
    return '<article class="ticket"><div class="order-head"><div><p class="ticket-context">' + esc(branch(order.branch)) + ' · ' + time(order.createdAt) + '</p><h3>Table ' + esc(order.tableName) + ' <small>#' + order.number + '</small></h3></div>' + badge(order.status) + '</div>'
      + (active === 'Service' && !['completed', 'rejected', 'cancelled'].includes(order.status) && serviceDay(order.createdAt) < serviceDay(Date.now()) ? '<p class="carryover">Unfinished from ' + esc(serviceDate.format(new Date(order.createdAt))) + '</p>' : '')
      + (active === 'Service' || minutes === null ? '' : '<p class="' + (delayed ? 'attention' : 'muted') + '">Prep time · ' + minutes + ' min' + (delayed ? ' · delayed' : '') + '</p>')
      + (waiting === null ? '' : '<p class="' + (waiting >= data.targetMinutes ? 'attention' : 'muted') + '">Waiting · ' + waiting + ' min</p>')
      + (order.kitchenIssue && !order.kitchenIssue.resolvedAt ? '<p class="attention">Kitchen issue · ' + esc(order.kitchenIssue.reason) + '</p>' : '')
      + (order.orderNote ? '<p class="attention">Whole-order note · ' + esc(order.orderNote) + '</p>' : '')
      + '<ul class="ticket-lines">' + order.items.map((line, index) => {
        if (active === 'Kitchen' && kitchenStation && stationFor(line) !== kitchenStation) return '';
        const itemAction = active === 'Kitchen' && order.status === 'preparing' && prep && order.items.some(item => item.prepStation)
          && !line.readyAt && !(order.kitchenIssue && !order.kitchenIssue.resolvedAt)
          ? command('item-ready', order.id, 'Mark item ready', 'data-line="' + index + '" data-prep-at="' + esc(prep.at) + '" aria-label="Mark ' + esc(line.name) + ' ready"') : '';
        return '<li><strong>' + line.quantity + ' × ' + esc(line.name) + '</strong>'
          + (line.prepStation && active === 'Kitchen' ? '<small>' + esc(line.prepStation) + '</small>' : '')
        + (line.options.length ? '<small>' + esc(line.options.map(option => option.name).join(', ')) + '</small>' : '')
        + (line.notes ? '<small class="attention">Kitchen note · ' + esc(line.notes) + '</small>' : '')
          + (line.readyAt || (line.prepStation && order.status === 'ready') ? '<small>Item ready</small>' : '')
          + itemAction + '</li>';
      }).join('') + '</ul>'
      + (active === 'Kitchen' ? '' : '<p>' + (order.payAfter ? 'Pay after' : 'Payment') + ' · ' + currency(order.total) + ' ' + badge(order.payment.status) + '</p>')
      + (order.payment.method === 'simulated' ? '<p class="muted">QR Ph test order</p>' : '')
      + (order.payAfter && order.status === 'served' && order.payment.status === 'pending' ? '<p class="muted">Record full payment to complete this order.</p>' : '')
      + (servingWait !== null && active !== 'Kitchen' ? '<p class="muted">Ready for ' + (servingWait >= 1440 ? Math.floor(servingWait / 1440) + 'd' : servingWait >= 60 ? Math.floor(servingWait / 60) + 'h ' + servingWait % 60 + 'm' : servingWait + ' min') + ' · '
        + esc(order.servingAssignment === 'mine' ? 'Assigned to you' : order.servingAssignee || (order.servingAssignment === 'claimed' ? 'Claimed by another waiter' : 'Unassigned')) + '</p>' : '')
      + orderActions(order) + '</article>';
  }
  function kitchen() {
    const columns = [
      [['received'], 'New orders', 'No new kitchen orders.'],
      [['confirmed', 'preparing'], 'In progress', 'Nothing being prepared.'],
      [['ready'], 'Recently ready', 'Nothing ready to serve.']
    ];
    const stationNames = new Set(data.orders.filter(order => order.kitchenReleased && ['received', 'confirmed', 'preparing', 'ready'].includes(order.status))
      .flatMap(order => order.items.map(stationFor)));
    if (kitchenStation) stationNames.add(kitchenStation);
    const stationPicker = [...stationNames].some(name => name !== 'General')
      ? toolbar('Kitchen station', select('kitchen-station', 'Show tickets for', [['', 'All stations'], ...[...stationNames].sort().map(name => [name, name])], kitchenStation)) : '';
    return stationPicker + '<div class="kitchen-grid">' + columns.map(([statuses, title, fallback], index) => {
      const orders = data.orders.filter(order => statuses.includes(order.status) && order.kitchenReleased
        && (!kitchenStation || order.items.some(line => stationFor(line) === kitchenStation))).sort((a, b) =>
        Date.parse(a.serviceApprovedAt || a.payment.paidAt || a.createdAt) - Date.parse(b.serviceApprovedAt || b.payment.paidAt || b.createdAt));
      return '<section class="kitchen-column" data-lane="' + index + '"><h2>' + ui(title) + ' <span>' + orders.length + '</span></h2>' + (orders.length ? orders.map(ticket).join('') : '<p class="muted">' + fallback + '</p>') + '</section>';
    }).join('') + '</div>';
  }
  function orderResults() {
    const dateString = instant => new Date(Date.parse(instant) + 8 * 3600000).toISOString().slice(0, 10);
    const found = data.orders.filter(order => (!orderStatus || order.status === orderStatus) && (!orderDate || dateString(order.createdAt) === orderDate)
      && (!orderPayment || order.payment.status === orderPayment)
      && ('#' + order.number + ' table ' + order.tableName + ' ' + branch(order.branch)).toLowerCase().includes(orderSearch.toLowerCase())).reverse();
    const results = document.querySelector('#order-results');
    results.innerHTML = found.length ? '<div class="ticket-grid">' + found.map(ticket).join('') + '</div>' : empty('No orders match these filters. New orders will appear here.');
  }
  let serviceOrderLookupOpen = false;
  function orderLookup() {
    return '<div class="filters"><label><span data-copy="Find an order">Find an order</span><input type="search" id="order-search" placeholder="Order number or table" data-copy-placeholder="Order number or table"></label>'
      + select('order-status', 'Preparation', [['', 'Any status'], ...Object.entries(labels).filter(([key]) => !['paid', 'failed', 'pending', 'refunded'].includes(key))], orderStatus)
      + (data.role === 'kitchen' ? '' : select('order-payment', 'Payment', [['', 'Any payment'], ['pending', 'Awaiting payment'], ['paid', 'Paid'], ['refunded', 'Refunded'], ['failed', 'Failed']], orderPayment))
      + '<label><span data-copy="Order date (PH time)">Order date (PH time)</span><input type="date" id="order-date" value="' + esc(orderDate) + '"></label></div><div id="order-results"></div>';
  }
  function bindOrderLookup() {
    document.querySelector('#order-search').value = orderSearch;
    document.querySelector('#order-search').oninput = e => { orderSearch = e.target.value; orderResults(); };
    document.querySelector('[name="order-status"]').onchange = e => { orderStatus = e.target.value; orderResults(); };
    const paymentFilter = document.querySelector('[name="order-payment"]');
    if (paymentFilter) paymentFilter.onchange = e => { orderPayment = e.target.value; orderResults(); };
    document.querySelector('#order-date').onchange = e => { orderDate = e.target.value; orderResults(); };
    orderResults();
  }
  const balanceDue = order => order.splits.length ? order.splits.filter(share => !share.paid).reduce((sum, share) => sum + share.amount, 0) : order.total;
  const openOrders = orders => orders.filter(order => !['completed', 'rejected', 'cancelled'].includes(order.status));
  function assistanceActions(entry) {
    if (entry.assignment === 'claimed' && data.role !== 'admin') return '<span class="muted">Claimed by another staff member</span>';
    return '<div class="actions">' + (entry.assignment === 'available' ? command('claim-assistance', entry.id, 'Claim request') : '')
      + command('assist', entry.id, 'Resolve request') + '</div>';
  }
  function serviceTableMap() {
    const tableCount = predicate => data.tables.filter(predicate).length;
    const helpCount = tableCount(row => data.assistance.some(request => request.table === row.code && request.kind !== 'bill'));
    const billCount = tableCount(row => data.assistance.some(request => request.table === row.code && request.kind === 'bill'));
    const readyCount = tableCount(row => openOrders(data.orders.filter(order => order.table === row.code)).some(order => !(order.kitchenIssue && !order.kitchenIssue.resolvedAt)
      && (order.status === 'ready' || (order.status === 'preparing' && order.kitchenReleased && order.items.some(item => item.readyAt)))));
    const freeCount = tableCount(row => row.active && !data.sessions.some(session => session.table === row.code) && !openOrders(data.orders.filter(order => order.table === row.code)).length);
    return '<div class="floor-header"><div><h2>Tables</h2><p class="table-map-intro">Select a table to see its orders and requests.</p></div><span class="floor-count">' + data.tables.length + ' tables</span></div>'
      + '<div class="floor-summary" aria-label="Floor overview">' + [[helpCount, 'Need service'], [readyCount, 'Ready to serve'], [billCount, 'Checkout requests'], [freeCount, 'Empty tables']].map(([count, label]) => '<div><strong>' + count + '</strong><span>' + label + '</span></div>').join('') + '</div>'
      + '<div class="table-map-legend" aria-label="Table status colors"><span data-state="help">Needs service</span><span data-state="ready">Ready to serve</span><span data-state="bill">Checkout requested</span><span data-state="open">Occupied</span><span data-state="free">Empty</span></div>'
      + (data.tables.length ? data.branches.map(location => {
      const tiles = data.tables.filter(row => row.branch === location.id).map(row => {
        const requests = data.assistance.filter(entry => entry.table === row.code);
        const active = data.sessions.some(session => session.table === row.code);
        const orders = openOrders(data.orders.filter(order => order.table === row.code));
        const cashDue = orders.filter(order => order.payment.status === 'pending' && order.payment.method === 'cash').reduce((sum, order) => sum + balanceDue(order), 0);
        const help = requests.some(entry => entry.kind !== 'bill');
        const bill = requests.some(entry => entry.kind === 'bill');
        const ready = orders.some(order => !(order.kitchenIssue && !order.kitchenIssue.resolvedAt)
          && (order.status === 'ready' || (order.status === 'preparing' && order.kitchenReleased && order.items.some(item => item.readyAt))));
        const state = !row.active ? 'disabled' : help ? 'help' : ready ? 'ready' : bill ? 'bill' : active || orders.length ? 'open' : 'free';
        const notices = [help && 'Needs service', ready && 'Ready to serve', bill && 'Checkout requested'].filter(Boolean);
        if (!notices.length) notices.push({ disabled: 'Disabled', open: 'Occupied', free: 'Empty' }[state]);
        return '<button class="table-tile" data-service-table="' + esc(row.code) + '" data-state="' + state + '"><span class="table-shape"><span class="table-prefix">Table</span><strong>' + esc(row.name)
          + '</strong></span><span class="table-tile-notices">' + notices.map(label => '<span>' + label + '</span>').join('')
          + '</span>' + (cashDue ? '<small>' + currency(cashDue) + ' due</small>' : '') + '</button>';
      });
      return tiles.length ? '<section class="table-map-branch"><h3>' + esc(location.name) + '</h3><div class="table-map-grid">' + tiles.join('') + '</div></section>' : '';
    }).join('') : empty('No tables are configured.'));
  }
  function showServiceTable(code) {
    const row = data.tables.find(table => table.code === code);
    if (!row) return;
    const sessions = data.sessions.filter(session => session.table === code);
    const orders = openOrders(data.orders.filter(order => order.table === code));
    const requests = data.assistance.filter(entry => entry.table === code);
    showModal('Table ' + row.name, '<p class="muted">' + esc(branch(row.branch)) + ' · ' + (sessions.length ? 'Open' : row.active ? 'Free' : 'Disabled') + '</p>'
      + (sessions.length && row.active ? '<section class="service-table-reset" aria-label="Clear table"><div><h3>Guests have left?</h3><p>Clear this table to make it available for the next guests.</p></div><button class="button" data-edit="table-ready" data-id="' + esc(row.code) + '">Clear table</button></section>' : '')
      + '<section class="service-table-detail"><h3>Requests</h3>' + (requests.length ? requests.map(entry => '<div class="floor-request"><strong>' + (entry.kind === 'bill' ? 'Checkout requested' : esc(assistanceLabel(entry.kind))) + '</strong><span class="muted">Requested ' + time(entry.createdAt) + '</span>'
        + (entry.kind === 'bill' ? command('assist', entry.id, 'Dismiss request') : assistanceActions(entry)) + '</div>').join('') : empty('No active requests.')) + '</section>'
      + '<section class="service-table-detail"><h3>Current orders</h3>' + (orders.length ? orders.map(ticket).join('') : empty('No open orders for this table.')) + '</section>'
      + '<div class="service-table-qr"><button class="button light small" data-qr="' + esc(row.code) + '">Show table QR</button></div>');
    dialog.dataset.serviceTable = row.code;
  }
  function service() {
    const current = openOrders(data.orders).sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    const issues = current.filter(order => order.kitchenIssue && !order.kitchenIssue.resolvedAt);
    const ready = current.filter(order => order.status === 'ready' && !issues.includes(order));
    const served = current.filter(order => order.status === 'served' && !issues.includes(order));
    const approval = current.filter(order => order.awaitingServiceApproval);
    const awaiting = current.filter(order => order.payment.method === 'cash' && order.payment.status === 'pending'
      && !issues.includes(order) && !order.awaitingServiceApproval && !['ready', 'served'].includes(order.status));
    const partial = current.filter(order => order.status === 'preparing' && order.kitchenReleased && order.items.some(line => line.readyAt) && !issues.includes(order));
    const assistance = data.assistance.filter(row => row.kind !== 'bill');
    const bills = data.assistance.filter(row => row.kind === 'bill' && current.some(order => order.id === row.orderId && order.payment.status === 'pending'));
    const earlier = current.filter(order => serviceDay(order.createdAt) < serviceDay(Date.now())).length;
    const section = (title, count, body, kind = '') => count ? '<section class="service-task-section" data-kind="' + kind + '"><div class="service-section-title"><h3>' + title + '</h3><span>' + count + '</span></div>' + body + '</section>' : '';
    const tickets = orders => '<div class="service-ticket-list">' + orders.map(ticket).join('') + '</div>';
    const request = entry => '<article class="service-request-row"><div><strong>Table ' + esc(entry.tableName) + '</strong><p>' + (entry.kind === 'bill' ? 'Checkout requested' : esc(assistanceLabel(entry.kind)))
      + '</p><small>' + (serviceDay(entry.createdAt) < serviceDay(Date.now()) ? esc(serviceDate.format(new Date(entry.createdAt))) + ' · ' : '') + time(entry.createdAt) + '</small></div><div>'
      + (entry.kind === 'bill' ? '<button class="button light small" data-service-table="' + esc(entry.table) + '">View bill</button>' : assistanceActions(entry)) + '</div></article>';
    const tasks = section('Ready to serve', ready.length, tickets(ready), 'ready')
      + section('Guests need help', assistance.length, assistance.map(request).join(''), 'help')
      + section('Checkout requests', bills.length, bills.map(request).join(''), 'bill')
      + section('Review pay-after orders', approval.length, tickets(approval))
      + section('Collect cash', awaiting.length, tickets(awaiting))
      + section('Kitchen needs attention', issues.length, tickets(issues))
      + section('Some dishes are ready', partial.length, tickets(partial));
    return '<div class="service-shift"><div><h2>Today’s service</h2><p>' + esc(new Intl.DateTimeFormat('en-PH', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'Asia/Manila' }).format(Date.now())) + ' · Philippine time</p></div>'
      + (earlier ? '<span class="carryover">' + earlier + ' unfinished order' + (earlier === 1 ? '' : 's') + ' from earlier days</span>' : '') + '</div>'
      + '<div class="service-layout"><section class="service-floor" aria-label="Restaurant tables">' + serviceTableMap() + '</section>'
      + '<section class="service-tasks" aria-label="Service tasks"><div class="service-queue-heading"><h2>Needs action</h2><span>Oldest first in each group</span></div>'
      + (tasks || '<div class="service-clear"><h3>' + (served.length ? 'No new requests' : 'You’re caught up') + '</h3><p>' + (served.length ? 'Served orders awaiting completion are listed below.' : 'New requests and ready orders will appear here.') + '</p></div>') + '</section></div>'
      + section('Served · Finish these orders', served.length, tickets(served), 'served')
      + (data.role === 'service' ? '<details class="service-order-lookup"' + (serviceOrderLookupOpen ? ' open' : '') + '><summary>Find an order</summary><p class="muted">Search current and past orders by table, status, or date.</p>' + orderLookup() + '</details>' : '');
  }
  function menu() {
    const selected = data.menus.find(row => row.id === selectedMenu);
    const categories = data.categories.filter(row => (row.menuId || 'default') === selectedMenu);
    const assigned = data.branches.filter(row => (row.menuId || 'default') === selectedMenu);
    return '<div class="admin-setup-picker">' + select('admin-menu', 'Menu', data.menus.map(row => [row.id, row.name]), selectedMenu)
      + '<div class="actions">' + edit('menu', '', 'Add menu') + edit('menu', selected.id, 'Rename menu') + '</div></div>'
      + '<p class="muted">' + (assigned.length ? 'Served at ' + esc(assigned.map(row => row.name).join(', ')) + '.'
        : 'No branches use this menu yet. Assign it from the branch settings.') + '</p>'
      + toolbar('Dishes', categories.length ? edit('menu-item', '', 'Add menu item') : '')
      + table(['Dish', 'Category', 'Price', 'Availability', 'Actions'], data.menu.filter(item => categories.some(row => row.id === item.category)).map(item => [
        '<strong>' + esc(item.name) + '</strong>' + (item.featured ? '<small>Featured</small>' : ''),
        esc(data.categories.find(row => row.id === item.category)?.name), currency(item.price), item.available ? 'Available' : 'Sold out',
        '<div class="actions">' + edit('menu-item', item.id) + command('menu-item', item.id, item.available ? 'Mark sold out' : 'Make available', 'data-toggle="true"')
          + command('menu-item', item.id, 'Archive', 'data-archive="true"') + '</div>'
      ]), categories.length ? 'No dishes in this menu yet.' : 'Add a category before adding dishes.')
      + toolbar('Categories', edit('category', '', 'Add category'))
      + table(['Name', 'Actions'], categories.map(row => [esc(row.name), '<div class="actions">' + edit('category', row.id)
        + command('category', row.id, 'Archive', 'data-archive="true"') + '</div>']), 'Add a category before creating a dish.');
  }
  function tables() {
    if (data.role === 'service') return serviceTableMap();
    return toolbar('Restaurant tables', data.role === 'admin' ? edit('table', '', 'Add table') : '')
      + table(['Table', 'Branch', 'Availability', 'Sessions', 'Actions'], data.tables.map(row => [
        '<strong>Table ' + esc(row.name) + '</strong>', esc(branch(row.branch)), row.active ? 'Open' : 'Disabled',
        data.sessions.filter(session => session.table === row.code).length,
        '<div class="actions">' + (data.role === 'admin' ? edit('table', row.code) : '')
          + '<button class="button light small" data-qr="' + esc(row.code) + '">Table QR</button></div>'
      ]), 'No tables yet. Add a table to generate its QR code.')
      + (data.role === 'admin' ? toolbar('Branches', edit('branch', '', 'Add branch'))
      + table(['Branch', 'Menu', 'Ordering', 'Tables', 'Action'], data.branches.map(row => [
        esc(row.name) + (row.address ? '<small>' + esc(row.address) + '</small>' : ''),
        esc(data.menus.find(menu => menu.id === (row.menuId || 'default'))?.name || 'Main menu'),
        row.orderingPaused ? 'Paused' : row.opensAt && row.closesAt ? esc(row.opensAt + '–' + row.closesAt) + ' daily' : '24 hours',
        data.tables.filter(t => t.branch === row.id).length, edit('branch', row.id, 'Edit branch')
      ]), 'No branches yet.') : '');
  }
  function renderSales(restoreId) {
    salesObserver?.disconnect();
    const source = salesSelection.sample ? salesSample : data;
    content.innerHTML = salesDashboard(source, salesSelection, { esc, currency, table });
    if (isAdmin) {
      const selectBranch = content.querySelector('#sales-branch')?.closest('label');
      reportBranch.replaceChildren(...(selectBranch ? [selectBranch] : []));
    }
    const canvas = content.querySelector('#sales-trend');
    if (canvas) {
      const points = [...buildSalesReport(source.orders, salesSelection).daily.values()];
      drawSalesTrend(canvas, points);
      if ('ResizeObserver' in window) {
        salesObserver = new ResizeObserver(() => drawSalesTrend(canvas, points));
        salesObserver.observe(canvas);
      }
    }
    if (restoreId) root.querySelector('#' + restoreId)?.focus();
  }
  function overview() {
    const stats = data.analytics;
    const counts = Object.fromEntries(['received', 'preparing', 'ready', 'completed'].map(status => [status, data.orders.filter(row => row.status === status).length]));
    const setupRows = [
      ['Restaurant profile', 'Business name, taxes, and service charge', edit('settings', '', 'Edit business details')],
      ['Branches', data.branches.length + ' configured', edit('branch', '', 'Add branch')],
      ['Tables & QR codes', data.tables.length + ' configured', edit('table', '', 'Add table')],
      ['Menus', data.menus.length + ' configured', edit('menu', '', 'Add menu')]
    ];
    return '<section class="admin-setup"><h2><span data-copy="Business setup">Business setup</span></h2><ul class="setup-list">' + setupRows.map(([label, hint, action]) =>
      '<li><div><strong>' + label + '</strong><small>' + hint + '</small></div>' + action + '</li>').join('') + '</ul>'
      + '<div class="actions"><a class="inline-link" href="' + basePath + '/tables">Manage branches and table QRs</a>'
      + '<a class="inline-link" href="' + basePath + '/menu">Manage menus</a></div></section>'
      + '<div class="metrics">' + [['Orders today', stats.today], ['Sales today', currency(stats.daily)], ['Awaiting confirmation', counts.received], ['Preparing', counts.preparing], ['Ready', counts.ready], ['Completed', counts.completed]]
      .map(([title, value]) => '<article><span>' + title + '</span><strong>' + value + '</strong></article>').join('') + '</div>'
      + toolbar('Needs attention', '<a class="button light small" href="/staff/' + slug + '/orders">View orders</a>')
      + (counts.received ? '<div class="ticket-grid">' + data.orders.filter(row => row.status === 'received').map(ticket).join('') + '</div>' : empty('No orders awaiting confirmation.'))
      + toolbar('Sales and ordering trends', '<a class="button light small" href="/staff/' + slug + '/analytics">View analytics</a>')
      + toolbar('Recent guest feedback') + table(['Order', 'Table', 'Overall', 'Details'], data.orders
        .filter(order => order.feedback).sort((a, b) => Date.parse(b.feedback.at) - Date.parse(a.feedback.at)).slice(0, 20).map(order =>
          ['#' + order.number, esc(order.tableName), order.feedback.rating + ' / 5',
            esc(order.feedback.comment) + '<small>' + Object.entries(order.feedback.categories).map(([name, score]) =>
              esc(({ food: 'Food', service: 'Service', wait: 'Waiting time', cleanliness: 'Cleanliness', value: 'Value' })[name] || name) + ' ' + score + '/5').join(' · ') + '</small>']),
      'Guest ratings appear here after feedback is submitted.');
  }
  function render() {
    content.classList.toggle('service-content', active === 'Service' && !denied);
    if (denied) {
      content.innerHTML = '<section class="empty"><h2><span data-copy="Permission denied">Permission denied</span></h2><p><span data-copy="Your staff role can’t open this page.">Your staff role can’t open this page.</span></p><a class="button" href="/staff/' + slug + '"><span data-copy="Return to your staff dashboard">Return to your staff dashboard</span></a></section>';
      return;
    }
    if (active === 'Orders') {
      if (!document.querySelector('#order-results')) {
        content.innerHTML = orderLookup();
        bindOrderLookup();
      }
      orderResults(); return;
    }
    if (active === 'Kitchen') content.innerHTML = kitchen();
    if (active === 'Service') {
      const existingLookup = content.querySelector('.service-order-lookup');
      const lookupFocus = existingLookup?.contains(document.activeElement) ? document.activeElement : null;
      content.innerHTML = service();
      if (data.role === 'service') {
        let lookup = content.querySelector('.service-order-lookup');
        if (existingLookup) {
          lookup.replaceWith(existingLookup);
          lookup = existingLookup;
          orderResults();
          lookupFocus?.focus({ preventScroll: true });
        } else {
          lookup.addEventListener('toggle', () => { serviceOrderLookupOpen = lookup.open; });
          bindOrderLookup();
        }
      }
    }
    if (active === 'Menu') content.innerHTML = menu();
    if (active === 'Tables') content.innerHTML = tables();
    if (active === 'Overview') content.innerHTML = overview();
    if (active === 'Analytics') renderSales();
    if (active === 'People') content.innerHTML = toolbar('Staff accounts', edit('employee', '', 'Assign staff role'))
      + table(['Email or user ID', 'Role', 'Action'], data.employees.map(row => [esc(row.loginId || row.name || 'Existing account'), esc(row.role),
        '<div class="actions">' + edit('employee', row.key, 'Edit role')
        + (row.role !== 'revoked' && row.loginId && !row.loginId.includes('@') ? edit('employee-password', row.key, 'Reset password') : '')
        + '</div>']), 'No employees have been assigned roles.');
    if (active === 'Promotions') content.innerHTML = toolbar('Menu promotions', edit('promotion', '', 'Add promotion'))
      + table(['Promotion', 'Dish', 'Status', 'Action'], data.promotions.map(row => [esc(row.name), esc(menuItem(row.item)?.name), row.active ? 'Active' : 'Inactive', edit('promotion', row.id)]), 'No promotions have been added.');
    if (active === 'Payments') content.innerHTML = toolbar('Payment records') + table(['Order', 'Method', 'Total', 'Status', 'Recorded', 'Action'],
      [...data.orders].reverse().map(row => ['#' + row.number, row.payment.method === 'cash' ? 'Cash' : 'QR Ph test', currency(row.total),
        badge(row.payment.status), row.payment.paidAt ? new Date(row.payment.paidAt).toLocaleString('en-PH') : '—', orderActions(row)]), 'No payments or orders have been recorded.');
    if (active === 'Settings') content.innerHTML = toolbar('General system settings', edit('settings', '', 'Edit settings'))
      + '<dl class="settings"><dt>Restaurant</dt><dd>' + esc(data.settings.name) + '</dd><dt>Tax</dt><dd>' + data.settings.taxBps / 100 + '%</dd><dt>Service charge</dt><dd>' + data.settings.serviceBps / 100
      + '%</dd><dt>Preparation target</dt><dd>' + data.settings.targetMinutes + ' minutes</dd></dl>'
      + '<section class="configuration-menu">' + toolbar('Menu item prices', '<a class="button light small" href="/staff/' + slug + '/menu">Manage menu</a>')
      + table(['Dish', 'Price', 'Action'], data.menu.map(item => [esc(item.name), currency(item.price), edit('menu-item', item.id, 'Edit dish')]), 'No dishes have been added.')
      + '</section>' + (data.demo ? toolbar('Demo data') + '<button class="button light" data-reset>Reset demo restaurant</button>' : '');
  }
  function editForm(type, id) {
    if (type === 'table-ready') {
      const row = data.tables.find(table => table.code === id);
      if (row) form(type, 'Clear Table ' + row.name + ' for next guests',
        '<p>Confirm that all guests have left and the table is clean. KusinaFlow will check orders, payments, and requests before closing the visit.</p>'
        + '<input type="hidden" name="visit" value="' + (row.visit || 0) + '">', id);
      return;
    }
    if (type === 'reassign-serving') {
      const order = data.orders.find(row => row.id === id);
      if (!order || order.status !== 'ready' || data.role !== 'admin') return;
      const eligible = data.employees.filter(row => row.role === 'service')
        .map(row => [row.key, row.name || row.loginId || 'Service account']);
      form(type, 'Reassign serving task', select('employee', 'Assign to', [['queue', 'Return to Service queue'], ...eligible], 'queue')
        + '<input type="hidden" name="servingVersion" value="' + esc(order.servingVersion ?? 0) + '">', id);
      return;
    }
    if (type === 'flag-kitchen' || type === 'resolve-kitchen') {
      form(type, type === 'flag-kitchen' ? 'Flag kitchen issue' : 'Resolve kitchen issue',
        area('reason', type === 'flag-kitchen' ? 'What happened?' : 'How was it resolved?'), id);
      return;
    }
    if (type === 'menu-item') {
      const row = menuItem(id) || {};
      const menuId = data.categories.find(c => c.id === row.category)?.menuId || (id ? 'default' : selectedMenu);
      const categories = data.categories.filter(c => (c.menuId || 'default') === menuId);
      if (!categories.length) return notify('Create a menu category first.', true);
      form(type, id ? 'Edit menu item' : 'Add menu item', field('name', 'Dish name', row.name, 'required maxlength="100"')
        + select('category', 'Category', categories.map(c => [c.id, c.name]), row.category)
        + field('price', 'Price (₱)', row.price !== undefined ? row.price / 100 : '', 'type="number" min="0" step="0.01" required')
        + area('description', 'Description', row.description) + field('prepStation', 'Kitchen station (optional)', row.prepStation, 'maxlength="40"')
        + field('allergens', 'Allergens', row.allergens) + field('dietary', 'Dietary information', row.dietary)
        + '<label>HTTPS image URL<input type="url" name="image" value="' + esc(row.image?.startsWith('https://') ? row.image : '') + '"></label>'
        + '<label>Upload food image (up to 150 KB)<input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label>'
        + area('options', 'Add-ons (one per line, name | price in pesos)', row.options?.map(o => o.name + ' | ' + o.price / 100).join('\n'))
        + '<label>Suggested pairings<select name="pairs" multiple>' + data.menu.filter(item => item.id !== id).map(item => '<option value="' + esc(item.id) + '"'
          + (row.pairs?.includes(item.id) ? ' selected' : '') + '>' + esc(item.name) + '</option>').join('') + '</select></label>'
        + check('available', 'Available for ordering', row.available ?? true) + check('featured', 'Feature this dish', row.featured), id);
    }
    if (type === 'table') {
      const row = data.tables.find(t => t.code === id) || {};
      if (!data.branches.length) return editForm('branch', '');
      form(type, id ? 'Edit table' : 'Add table', field('name', 'Table number', row.name, 'required maxlength="28"')
        + select('branch', 'Branch', data.branches.map(b => [b.id, b.name]), row.branch)
        + check('active', 'Accept orders', row.active ?? true)
        + '<p class="muted">After saving, open Tables to download or print its QR code.</p>', id);
    }
    if (type === 'category' || type === 'menu') {
      const row = (type === 'category' ? data.categories : data.menus).find(r => r.id === id);
      form(type, (id ? 'Edit ' : 'Add ') + type, field('name', type === 'menu' ? 'Menu name' : 'Category name', row?.name, 'required maxlength="100"'), id);
    }
    if (type === 'branch') {
      const row = data.branches.find(r => r.id === id) || {};
      form(type, id ? 'Edit branch' : 'Add branch', field('name', 'Branch name', row.name, 'required maxlength="100"')
        + field('address', 'Address', row.address, 'maxlength="250"')
        + select('menuId', 'Menu served at this branch', data.menus.map(menu => [menu.id, menu.name]), row.menuId || 'default')
        + '<p class="muted" id="branch-hours-help">Daily hours in Philippine time. Leave both blank for 24-hour ordering.</p><div class="branch-hours">'
        + field('opensAt', 'Opens at', row.opensAt, 'type="time" aria-describedby="branch-hours-help"')
        + field('closesAt', 'Closes at', row.closesAt, 'type="time" aria-describedby="branch-hours-help"') + '</div>'
        + check('orderingPaused', 'Pause new orders at this branch', row.orderingPaused), id);
    }
    if (type === 'employee') {
      const row = data.employees.find(r => r.key === id);
      const roles = [['service', 'Service'], ['kitchen', 'Kitchen'], ['admin', 'Admin']];
      if (row) roles.push(['revoked', 'Revoke access']);
      const fields = row ? '<p>' + esc(row.loginId || row.name || 'Existing account') + '</p>'
        : field('loginId', 'Email or user ID', '', 'required maxlength="254" autocapitalize="none" spellcheck="false" aria-describedby="staff-login-help"')
          + '<p class="muted" id="staff-login-help">Use a staff email address or choose a new ID such as kitchen-01.</p>'
          + field('password', 'Password', '', 'type="password" autocomplete="new-password" minlength="10" maxlength="128" aria-describedby="staff-password-help"')
          + '<p class="muted" id="staff-password-help">Use at least 10 characters for a new account. Leave blank when assigning a role to an existing account.</p>';
      form(type, row ? 'Edit staff role' : 'Assign staff role', fields + select('role', 'Role', roles, row?.role), id);
    }
    if (type === 'employee-password') {
      const row = data.employees.find(r => r.key === id);
      if (!row) return;
      showModal('Reset staff password', '<p>Set a new password for <strong>' + esc(row.loginId) + '</strong>.</p>'
        + '<form data-form="employee-password" data-id="' + esc(id) + '">'
        + field('password', 'New password', '', 'type="password" autocomplete="new-password" minlength="10" maxlength="128" required aria-describedby="staff-reset-help"')
        + '<p class="muted" id="staff-reset-help">Use at least 10 characters. Share the new password privately with the staff member.</p>'
        + '<button class="button">Save new password</button><p class="feedback" role="status"></p></form>');
    }
    if (type === 'promotion') {
      const row = data.promotions.find(r => r.id === id) || {};
      if (!data.menu.length) return notify('Add a menu item first.', true);
      form(type, id ? 'Edit promotion' : 'Add promotion', field('name', 'Promotion name', row.name, 'required')
        + select('item', 'Promoted dish', data.menu.map(item => [item.id, item.name]), row.item) + check('active', 'Active promotion', row.active ?? true), id);
    }
    if (type === 'settings') {
      const row = data.settings;
      form(type, 'Edit restaurant', field('name', 'Restaurant name', row.name, 'required')
        + area('description', 'Guest menu description', row.description)
        + field('taxBps', 'Tax (%)', row.taxBps / 100, 'type="number" min="0" max="100" step="0.01" required')
        + field('serviceBps', 'Service charge (%)', row.serviceBps / 100, 'type="number" min="0" max="100" step="0.01" required')
        + field('targetMinutes', 'Preparation target (minutes)', row.targetMinutes, 'type="number" min="1" max="240" required')
        + check('payAfterEnabled', 'Allow Pay after with Service approval', row.payAfterEnabled)
        + check('assistanceEnabled', 'Allow digital assistance requests', row.assistanceEnabled));
    }
  }
  let refreshId = 0;
  let viewIsStale = false;
  dialog.addEventListener('close', () => {
    if (viewIsStale && !denied) { render(); viewIsStale = false; }
  });
  function showConnectionProblem(message) {
    const connection = document.querySelector('#staff-connection');
    live.hidden = true;
    if (connection.hidden || connection.textContent !== message) {
      connection.hidden = false;
      setCopy(connection, message);
    }
  }
  async function refresh(manual = false) {
    const id = ++refreshId;
    const next = await api('staff');
    if (id !== refreshId || navigator.onLine === false) return;
    lastSyncedAt = Date.now();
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
    data = next;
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
  content.addEventListener('change', event => {
    if (event.target.name === 'kitchen-station') {
      kitchenStation = event.target.value;
      render();
      content.querySelector('[name="kitchen-station"]')?.focus();
      return;
    }
    if (event.target.name === 'admin-menu') {
      selectedMenu = event.target.value;
      const url = new URL(location.href);
      url.searchParams.set('menu', selectedMenu);
      history.replaceState(history.state, '', url);
      render();
      content.querySelector('[name="admin-menu"]').focus();
      return;
    }
    const key = { 'sales-branch': 'branch', 'sales-status': 'status', 'sales-payment-scope': 'paymentScope' }[event.target.id];
    if (!key) return;
    salesSelection[key] = event.target.value;
    renderSales(event.target.id);
  });
  content.addEventListener('submit', event => {
    if (event.target.id !== 'sales-search-form') return;
    event.preventDefault();
    salesSelection.search = event.target.querySelector('#sales-search').value;
    renderSales('sales-search');
  });
  root.addEventListener('click', async event => {
    const button = event.target.closest('button');
    if (!button) return;
    const d = button.dataset;
    try {
      if (d.sound !== undefined) { await toggleKitchenSound(); return; }
      if (d.close !== undefined) dialog.close();
      if (d.logout !== undefined) { await api('logout', {}, 'POST'); location.assign('/login?restaurant=' + slug); }
      if (d.edit) editForm(d.edit, d.id);
      if (d.serviceTable) showServiceTable(d.serviceTable);
      if (d.salesMode !== undefined) {
        const sample = !salesSelection.sample;
        const now = Date.now();
        if (sample) salesSample = sampleSales(now);
        Object.assign(salesSelection, { sample, now: sample ? now : undefined, days: 7, branch: '', search: '', status: '', paymentScope: 'business' });
        renderSales('sales-mode');
      }
      if (d.salesDays) {
        salesSelection.days = Number(d.salesDays);
        renderSales();
        content.querySelector('[data-sales-days="' + salesSelection.days + '"]').focus();
      }
      if (d.saleOrder) {
        const source = salesSelection.sample ? salesSample : data;
        const order = source.orders.find(row => row.id === d.saleOrder);
        if (!order) return;
        const payment = order.payment;
        const location = source.branches.find(row => row.id === order.branch)?.name || order.branch;
        showModal((salesSelection.sample ? 'Sample transaction #' : 'Transaction #') + order.number, '<p>Table ' + esc(order.tableName) + ' · ' + esc(location) + '</p>'
          + '<p>Order total: <strong>' + currency(order.total) + '</strong></p>'
          + '<p>Payment: ' + (payment.method === 'cash' ? 'Cash' : 'QR Ph test') + ' ' + badge(payment.status) + '</p>'
          + '<p>Fulfillment: ' + badge(order.status) + '</p><ul class="ticket-lines">' + order.items.map(line =>
            '<li><strong>' + line.quantity + ' × ' + esc(line.name) + '</strong> · ' + currency(line.amount) + '</li>').join('') + '</ul>'
          + (order.splits.length ? '<h3>Bill shares</h3><ul class="ticket-lines">' + order.splits.map(share =>
            '<li>' + esc(share.name) + ' · ' + currency(share.amount) + ' · ' + (share.paid ? time(share.paidAt || payment.paidAt) : 'Pending') + '</li>').join('') + '</ul>'
            : payment.paidAt ? '<p>Collected: ' + time(payment.paidAt) + '</p>' : '')
          + (payment.refundedAt ? '<p>Refunded: ' + currency(order.total) + ' · ' + time(payment.refundedAt) + '</p><p>' + esc(payment.refundReason) + '</p>' : ''));
      }
      if (d.qr) {
        const row = data.tables.find(t => t.code === d.qr);
        const link = guestUrl(d.qr);
        showModal('Table ' + row.name + ' QR', '<div class="qr-print"><img width="230" height="230" src="' + qrURL(link) + '" alt="Scannable table QR code">'
          + '<p>' + esc(data.name) + ' · Table ' + esc(row.name) + '</p><a href="' + esc(link) + '">Open table menu</a></div><div class="actions">'
          + '<a class="button" href="' + qrURL(link) + '" download="kusinaflow-table-qr.svg">Download QR code</a><button class="button light" data-print>Print QR code</button></div>');
      }
      if (d.print !== undefined) window.print();
      if (d.reset !== undefined) {
        showModal('Reset demo restaurant?', '<p>Orders, sessions, and menu changes for the demo restaurant will be cleared.</p><form data-form="reset"><button class="button">Reset demo data</button><p role="status" class="feedback"></p></form>');
      }
      if (d.task) {
        if (d.status === 'rejected' || d.archive || d.task === 'payment' || d.task === 'refund') {
          const cashOrder = d.task === 'payment' ? data.orders.find(row => row.id === d.id) : null;
          const cashShare = cashOrder?.splits.find(row => row.id === d.share);
          const due = cashShare?.amount ?? cashOrder?.total;
          const cashPanel = cashOrder ? '<div class="cash-summary"><p>Table ' + esc(cashOrder.tableName) + ' · Order #' + cashOrder.number + '</p>'
            + '<ul class="ticket-lines">' + cashOrder.items.map(line => '<li>' + line.quantity + ' × ' + esc(line.name) + '</li>').join('') + '</ul>'
            + '<p>Amount to collect: <strong>' + currency(due) + '</strong></p></div>' : '';
          const cashInputs = cashOrder ? '<p>Record this payment only after receiving the cash.</p><input type="hidden" name="split" value="' + esc(d.share) + '">'
            + '<label>Cash tendered (₱)<input name="tendered" type="number" inputmode="decimal" min="' + (due / 100).toFixed(2) + '" step="0.01" required value="' + (due / 100).toFixed(2) + '"></label>'
            + '<p>Change due: <output id="cash-change" aria-live="polite">' + currency(0) + '</output></p>' : '';
          showModal(cashOrder ? 'Cash collection' : button.textContent, cashPanel + '<form data-form="' + d.task + '" data-id="' + esc(d.id) + '">' + (d.status === 'rejected'
            ? '<input name="status" type="hidden" value="rejected">' + area('reason', 'Rejection reason') : '')
            + (d.archive ? '<input name="archive" type="hidden" value="true"><p>Remove this record from the active menu?</p>' : '')
            + cashInputs
            + (d.task === 'refund' ? '<p>Record a cash refund after returning the money. Demo digital refunds are simulated.</p>' + area('reason', 'Refund reason') : '')
            + '<button class="button">' + (cashOrder ? 'Record cash received' : 'Confirm') + '</button><p class="feedback" role="status"></p></form>');
          if (cashOrder) {
            const tendered = dialog.querySelector('[name="tendered"]');
            tendered.addEventListener('input', () => {
              dialog.querySelector('#cash-change').textContent = tendered.checkValidity()
                ? currency(Math.round(Number(tendered.value) * 100) - due) : '—';
            });
          }
        } else {
          const serviceTable = dialog.dataset.serviceTable;
          button.disabled = true;
          try {
            const refreshed = await send(d.task, { id: d.id, status: d.status, toggle: !!d.toggle, readyAt: d.readyAt, servingVersion: d.servingVersion, line: d.line, prepAt: d.prepAt });
            if (dialog.open && serviceTable) showServiceTable(serviceTable);
            else if (!refreshed) heading.focus({ preventScroll: true });
          }
          finally { button.disabled = false; }
        }
      }
      if (d.export !== undefined) {
        const csv = rows => rows.map(row => row.map(value => '"' + String(value).replaceAll('"', '""') + '"').join(',')).join('\r\n');
        const rows = [['Order', 'Philippine date', 'Timestamp (UTC)', 'Type', 'Method', 'Amount (PHP)'], ...data.analytics.activity.filter(row => (row.method === 'simulated') === (salesSelection.paymentScope === 'test')).map(row =>
          [row.number, row.date, row.timestamp, row.type, row.method === 'simulated' ? 'QR Ph test' : row.method, ((row.type === 'refund' ? -row.amount : row.amount) / 100).toFixed(2)])];
        const url = URL.createObjectURL(new Blob([csv(rows)], { type: 'text/csv' }));
        const a = document.createElement('a'); a.href = url; a.download = salesSelection.paymentScope === 'test' ? 'kusinaflow-test-payments.csv' : 'kusinaflow-sales.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (error) { notify(error.message, true); }
  });
  dialog.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.target;
    const values = new FormData(form);
    const task = form.dataset.form;
    const id = form.dataset.id;
    const input = { ...Object.fromEntries(values), ...(id ? { id } : {}) };
    if (task === 'payment') delete input.tendered;
    if (task === 'reassign-serving' && input.employee === 'queue') input.employee = '';
    const feedback = form.querySelector('.feedback');
    const button = form.querySelector('button');
    button.disabled = true;
    feedback.textContent = 'Saving…';
    try {
      if (task === 'menu-item' && !input.archive) {
        input.image = await asDataURL(values.get('photo')) || input.image;
        delete input.photo;
        input.price = Math.round(Number(input.price) * 100);
        input.options = input.options.split('\n').filter(s => s.trim()).map(s => {
          const [name, price] = s.split('|');
          return { name, price: price?.trim() ? Math.round(Number(price) * 100) : null };
        });
        input.pairs = values.getAll('pairs');
        input.available = values.has('available'); input.featured = values.has('featured');
      }
      if (task === 'table') { delete input.id; input.code = id; input.active = values.has('active'); }
      if (task === 'branch') input.orderingPaused = values.has('orderingPaused');
      if (task === 'category' && !id) input.menuId = selectedMenu;
      if (task === 'promotion') input.active = values.has('active');
      if (task === 'settings') {
        input.taxBps = Math.round(Number(input.taxBps) * 100);
        input.serviceBps = Math.round(Number(input.serviceBps) * 100);
        input.targetMinutes = Number(input.targetMinutes);
        input.payAfterEnabled = values.has('payAfterEnabled');
        input.assistanceEnabled = values.has('assistanceEnabled');
      }
      if (task === 'table-ready') input.visit = Number(input.visit);
      const refreshed = await send(task, input);
      dialog.close();
      if (!refreshed) heading.focus({ preventScroll: true });
      if (refreshed && task === 'menu' && !id) {
        selectedMenu = data.menus.find(menu => menu.name === input.name.trim())?.id || 'default';
        const url = new URL(basePath + '/menu', location.origin);
        url.searchParams.set('menu', selectedMenu);
        navigateStaff(url, { view: 'menu' }, true);
      }
    } catch (error) { feedback.textContent = error.message; }
    finally { button.disabled = false; }
  });
  updateHeading();
  render();
  keepViewSynced(refresh, (message, error) => {
    if (error?.status === 401) {
      location.assign('/login?restaurant=' + slug + '&next=' + encodeURIComponent(location.pathname));
    } else {
      showConnectionProblem(message);
    }
  });
}
