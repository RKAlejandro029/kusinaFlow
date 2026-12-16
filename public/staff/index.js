// Staff page controller: compose feature modules, own page state and navigate between screens.
// getFeatureContext exposes live getters; never cache a server snapshot inside a feature.
import { createDialogs } from './dialogs.js';
import { createOrderLookup } from './orders/lookup.js';
import { createStaffRefresh } from './refresh.js';
import { bindStaffEvents } from './events.js';
import { createTeamPage } from './team/index.js';
import { createPromotionsPage } from './promotions/index.js';
import { createPaymentsPage } from './payments/index.js';
import { createSettingsPage } from './settings/index.js';
import { createOrdersTicket } from './orders/ticket.js';
import { createKitchenIndex } from './kitchen/index.js';
import { createServiceRequests } from './service/requests.js';
import { createServiceTableMap } from './service/table-map.js';
import { createServiceTableDetails } from './service/table-details.js';
import { createServiceIndex } from './service/index.js';
import { createMenuIndex } from './menu/index.js';
import { createTablesIndex } from './tables/index.js';
import { createOverviewIndex } from './overview/index.js';
import { createForms } from './forms.js';
import { renderSidebar, initializeSidebar } from './sidebar.js';
import { setCopy, ui } from '../i18n.js';
import { api, badge, currency, esc, keepViewSynced, labels, notify, qrURL, root, shell, time } from '../app.js';
import { buildSalesReport, drawSalesTrend, salesDashboard, sampleSales } from '../sales.js';

import { sections, views, roleNames, assistanceLabel, orderSteps, field, area, check, select, empty, edit, command, table, asDataURL } from './shared.js';

// Entry called by app.js for a staff URL. Fetch the authorized staff snapshot, create
// feature helpers, build the shell, then start rendering and live updates. A failed
// initial API request rejects to app.js; later request errors use refresh.js.
export async function staffPage(slug, view) {
  // Features read current page state on each call, including polling updates.
  // Dependency bridge shared with feature modules. Getters read controller variables
  // at use time because polling replaces data. Setters publish edits to controller
  // state; assigning a destructured local variable alone would not update the page.
  // Factories may be created before the DOM, but must defer reads until their methods run.
  const getFeatureContext = () => ({
    get api() { return api; },
    get badge() { return badge; },
    get currency() { return currency; },
    get esc() { return esc; },
    get labels() { return labels; },
    get qrURL() { return qrURL; },
    get root() { return root; },
    get time() { return time; },
    get setCopy() { return setCopy; },
    get content() { return content; },
    get heading() { return heading; },
    get salesSelection() { return salesSelection; },
    get renderSales() { return renderSales; },
    get render() { return render; },
    get send() { return send; },
    get editForm() { return editForm; },
    get showServiceTable() { return showServiceTable; },
    get sampleSales() { return sampleSales; },
    get guestUrl() { return guestUrl; },
    get asDataURL() { return asDataURL; },
    get navigateStaff() { return navigateStaff; },
    get toggleKitchenSound() { return toggleKitchenSound; },
    get updateSync() { return updateSync; },
    get updateClock() { return updateClock; },
    get denied() { return denied; },
    get playNewOrderSound() { return playNewOrderSound; },
    get updateStaffContext() { return updateStaffContext; },
    get reportBranch() { return reportBranch; },
    get live() { return live; },
    set data(value) { data = value; },
    set selectedMenu(value) { selectedMenu = value; },
    set kitchenStation(value) { kitchenStation = value; },
    get salesSample() { return salesSample; },
    set salesSample(value) { salesSample = value; },
    get lastSyncedAt() { return lastSyncedAt; },
    set lastSyncedAt(value) { lastSyncedAt = value; },
    get active() { return active; },
    get area() { return area; },
    get assistanceActions() { return assistanceActions; },
    get assistanceLabel() { return assistanceLabel; },
    get balanceDue() { return balanceDue; },
    get basePath() { return basePath; },
    get branch() { return branch; },
    get check() { return check; },
    get command() { return command; },
    get data() { return data; },
    get dialog() { return dialog; },
    get edit() { return edit; },
    get empty() { return empty; },
    get field() { return field; },
    get form() { return form; },
    get kitchenStation() { return kitchenStation; },
    get menuItem() { return menuItem; },
    get notify() { return notify; },
    get openOrders() { return openOrders; },
    get orderActions() { return orderActions; },
    get orderLookup() { return orderLookup; },
    get orderSteps() { return orderSteps; },
    get select() { return select; },
    get selectedMenu() { return selectedMenu; },
    get serviceDate() { return serviceDate; },
    get serviceDay() { return serviceDay; },
    get serviceOrderLookupOpen() { return serviceOrderLookupOpen; },
    get serviceTableMap() { return serviceTableMap; },
    get showModal() { return showModal; },
    get slug() { return slug; },
    get stationFor() { return stationFor; },
    get table() { return table; },
    get ticket() { return ticket; },
    get toolbar() { return toolbar; }
  });
  // Create each feature once. These return render/action functions, not separate
  // copies of restaurant data. Reuse them on every route change and refresh so event
  // listeners and feature state are not duplicated.
  const { orderActions, ticket } = createOrdersTicket(getFeatureContext);
  const { kitchen } = createKitchenIndex(getFeatureContext);
  const { assistanceActions } = createServiceRequests(getFeatureContext);
  const { serviceTableMap } = createServiceTableMap(getFeatureContext);
  const { showServiceTable } = createServiceTableDetails(getFeatureContext);
  const { service } = createServiceIndex(getFeatureContext);
  const { menu } = createMenuIndex(getFeatureContext);
  const { tables } = createTablesIndex(getFeatureContext);
  const { overview } = createOverviewIndex(getFeatureContext);
  const { editForm } = createForms(getFeatureContext);

  const { team } = createTeamPage(getFeatureContext);
  const { promotions } = createPromotionsPage(getFeatureContext);
  const { payments } = createPaymentsPage(getFeatureContext);
  const { settings } = createSettingsPage(getFeatureContext);
  // The server filters this snapshot by staff permissions. Use it for the visible
  // navigation and actions; hiding a button is only a UX measure, not authorization.
  // Load the restaurant information this staff account is allowed to see.
  // The variable data holds that information; later updates replace it with
  // a newer copy so the screen can show current orders and requests.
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
  const serviceDay = value => new Date(new Date(value).getTime() + 8 * 3600000).toISOString().slice(0, 10);
  const serviceDate = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', timeZone: 'Asia/Manila' });
  const roleName = roleNames[data.role];
  const sidebar = renderSidebar({ data, allowed, isAdmin, roleName, basePath });
  shell('<main class="wrap staff staff-console" data-role="' + esc(data.role) + '">' + sidebar
    + '<div class="staff-workspace"><section class="board-title"><div><p class="staff-location" id="staff-restaurant"></p><h1 id="staff-heading" tabindex="-1"></h1><p id="staff-view-summary" class="muted"></p></div>'
    + '<div class="staff-meta"><span id="staff-live" class="live-status" hidden><span data-copy="Live">Live</span></span><span id="staff-clock" hidden></span><span id="staff-last-sync" class="staff-location" hidden></span><button class="button light small" type="button" id="kitchen-sound" data-sound aria-pressed="false" hidden><span data-copy="Kitchen sounds">Kitchen sounds</span></button></div></section>'
    + '<p class="connection-notice" id="staff-connection" role="status" hidden></p>'
    + '<section id="staff-content"></section></div><dialog id="staff-dialog" aria-labelledby="staff-dialog-title"></dialog></main>');
  const staffNavigation = document.querySelector('#staff-console-navigation');
  if (data.role === 'service') staffNavigation.hidden = true;
  const desktopStaff = matchMedia('(min-width: 64rem)');
  const consoleRoot = root.querySelector('.staff-console');
  initializeSidebar({ root, data, staffNavigation, desktopStaff, consoleRoot });
  const reportBranch = document.querySelector('#staff-report-branch');
  root.classList.add('staff-console-root');
  const theme = root.querySelector('.top [data-theme-toggle]');
  const language = root.querySelector('.top .language-control');
  if (theme && language) root.querySelector('.staff-account-actions').prepend(language, theme);
  const tabletStaff = matchMedia('(min-width:40rem)');
  const syncNavigation = () => { staffNavigation.open = desktopStaff.matches || isAdmin && tabletStaff.matches; };
  tabletStaff.addEventListener('change', syncNavigation);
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
  // Update the last-successful-sync label and Kitchen sound control. This describes
  // our latest server read, not proof that other devices have already refreshed.
  function updateSync() {
    lastSync.hidden = denied || !['Service', 'Kitchen'].includes(active);
    lastSync.textContent = 'Last synced · ' + syncTime.format(lastSyncedAt);
    soundButton.hidden = denied || active !== 'Kitchen';
  }
  // Give Kitchen a short alert for newly received released orders. Browsers require
  // a user gesture to activate audio, so play only after the sound toggle enabled it.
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
  // Recalculate sidebar task counts from the current snapshot. Counts are display
  // metadata; task eligibility and ownership are still checked by the API.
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
  // Keep page title, summary, live controls and active sidebar link in sync with
  // the selected screen. Clear the Insights-only branch control when leaving it.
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
    const moreButton = root.querySelector('[data-staff-more]');
    if (moreButton) {
      if (!denied && !['Overview', 'Kitchen', 'Service', 'Orders'].includes(active)) moreButton.setAttribute('aria-current', 'true');
      else moreButton.removeAttribute('aria-current');
    }
  }
  // Recognize only same-origin staff routes we can render without a full reload.
  // Return null for unrelated links so normal browser navigation can handle them.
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
  // Move to a staff screen: optionally update browser history, resolve role access,
  // close the previous dialog, disconnect the sales chart, and render the new view.
  // Restore heading focus so keyboard users know the screen changed.
  function navigateStaff(url, target, push) {
    if (push && url.href !== location.href) history.pushState(null, '', url);
    denied = Boolean(target.view && !resolveView(target.view));
    active = resolveView(target.view) || allowed[0];
    if (active === 'Menu') selectedMenu = menuFromUrl(url);
    if (dialog.open) dialog.close();
    salesObserver?.disconnect();
    content.replaceChildren();
    if (!desktopStaff.matches && !(isAdmin && tabletStaff.matches)) staffNavigation.open = false;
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

  const { showModal, form } = createDialogs(dialog);
  function toolbar(title, button = '') { return '<div class="section-head"><h2>' + ui(title) + '</h2>' + button + '</div>'; }

  let serviceOrderLookupOpen = false;
  const { orderResults, orderLookup, bindOrderLookup } = createOrderLookup(getFeatureContext);
  const balanceDue = order => order.splits.length ? order.splits.filter(share => !share.paid).reduce((sum, share) => sum + share.amount, 0) : order.total;
  const openOrders = orders => orders.filter(order => !['completed', 'rejected', 'cancelled'].includes(order.status));

  // Render Insights from live data or the explicitly selected sample dataset.
  // Disconnect the old ResizeObserver before replacing its canvas to avoid drawing
  // into detached elements. Optionally restore the filter that triggered the render.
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

  // Choose the current feature renderer. Service keeps its order lookup state;
  // Orders preserves mounted filters; Insights owns its chart lifecycle. This router
  // changes markup only: writes must go through events.js and refresh.js.
  function render() {
    content.classList.toggle('service-content', active === 'Service' && !denied);
    // If someone opens a staff page their account cannot use, explain that
    // access is denied and offer a return link instead of showing that screen.
    if (denied) {
      content.innerHTML = '<section class="empty"><h2><span data-copy="Permission denied">Permission denied</span></h2><p><span data-copy="Your staff role can’t open this page.">Your staff role can’t open this page.</span></p><a class="button" href="/staff/' + slug + '"><span data-copy="Return to your staff dashboard">Return to your staff dashboard</span></a></section>';
      return;
    }
    // The Orders page has a search box and filters. Keep those controls in
    // place while updating results so staff do not lose what they are typing.
    if (active === 'Orders') {
      if (!document.querySelector('#order-results')) {
        content.innerHTML = orderLookup();
        bindOrderLookup();
      }
      orderResults(); return;
    }
    // Send the latest information to the Kitchen page builder. It turns the
    // orders into the New, In progress and Recently ready columns.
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
    if (active === 'People') content.innerHTML = team();
    if (active === 'Promotions') content.innerHTML = promotions();
    if (active === 'Payments') content.innerHTML = payments();
    if (active === 'Settings') content.innerHTML = settings();
  }

  const { refresh, send, showConnectionProblem } = createStaffRefresh(getFeatureContext);
  bindStaffEvents(getFeatureContext);
  updateHeading();
  render();
  // Start the shared polling/wake-up scheduler. It forwards refresh errors here:
  // a 401 returns staff to login; other errors mark the current screen as stale.
  keepViewSynced(refresh, (message, error) => {
    if (error?.status === 401) {
      location.assign('/login?restaurant=' + slug + '&next=' + encodeURIComponent(location.pathname));
    } else {
      showConnectionProblem(message);
    }
  });
}
