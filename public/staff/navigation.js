// Role-aware shell, URL navigation, sidebar counts, and heading focus.
import { setCopy, ui } from '../i18n.js';
import { esc, root, shell } from '../app.js';

const sections = {
  admin: [
    'Overview',
    'Orders',
    'Kitchen',
    'Service',
    'Menu',
    'Tables',
    'People',
    'Payments',
    'Analytics',
    'Promotions',
    'Settings'
  ],
  kitchen: ['Kitchen', 'Orders'],
  service: ['Service', 'Tables', 'Orders']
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
  [
    'Live',
    [
      ['Overview', 'Today', 'M12 2v2m0 16v2M2 12h2m16 0h2M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z'],
      ['Kitchen', 'Kitchen', 'M12 3c2 4-2 5 1 8l2-3c2 3 3 4 3 7a6 6 0 0 1-12 0c0-4 4-6 6-12Z'],
      ['Service', 'Floor', 'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z'],
      ['Orders', 'Orders', 'M5 3h14v18l-4-2-3 2-3-2-4 2zM8 8h8m-8 4h8']
    ]
  ],
  [
    'Manage',
    [
      ['Menu', 'Menu', 'M4 4h14v16H4zM8 8h6m-6 4h6'],
      ['Tables', 'Tables & QR', 'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h3v3h-3zm4 4h3v3h-3z'],
      ['People', 'Team', 'M15 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM3 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2'],
      ['Promotions', 'Promos', 'M3 3h8l10 10-8 8L3 11zM7 7h.01']
    ]
  ],
  [
    'Reports',
    [
      ['Analytics', 'Insights', 'M3 20h18M4 15l5-5 4 3 7-8m-5 0h5v5'],
      ['Payments', 'Payments', 'M3 5h18v14H3zm0 5h18m-14 5h3']
    ]
  ],
  [
    'System',
    [['Settings', 'Settings', 'M3 6h6m4 0h8M3 12h11m4 0h3M3 18h3m4 0h11M9 4v4m5 2v4M6 16v4']]
  ]
];

const adminIcon = path =>
  '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'
  + path
  + '"/></svg>';

const roleNames = { admin: 'Admin', kitchen: 'Kitchen', service: 'Service' };

export function createStaffNavigation(state, slug, view, { render, menuFromUrl, disconnectSales, updateStatus }) {
  const allowed = sections[state.data.role];
  const isAdmin = state.data.role === 'admin';
  const basePath = '/staff/' + slug;

  const titleOf = name => isAdmin && name === 'Analytics'
    ? 'Insights'
    : state.data.role === 'kitchen' && name === 'Orders'
      ? 'Kitchen orders'
      : views[name]?.[1] || name;

  const summaryOf = name => state.data.role === 'kitchen' && name === 'Orders'
    ? 'Look up tickets released to the kitchen.'
    : views[name]?.[2] || '';

  const resolveView = key => allowed.find(name => name.toLowerCase() === key);

  state.denied = Boolean(view && !resolveView(view));
  state.active = resolveView(view) || allowed[0];

  state.selectedMenu = menuFromUrl(new URL(location.href));

  const roleName = roleNames[state.data.role];
  const groups = adminGroups.map(([label, links]) => [label, links.filter(([name]) =>
    allowed.includes(name))]).filter(([, links]) => links.length);

  const sectionLabel = (name, label) => !isAdmin && name === 'Tables' ? 'Tables' : label;

  const sidebar =
    '<aside class="staff-rail"><div class="staff-console-brand"><a class="brand" href="' + basePath
    + '"><img src="/logo.svg" width="48" height="48" alt=""><span>Kusina<b>Flow</b></span></a></div>'
    + '<div class="staff-context"><strong id="staff-context-name">' + esc(state.data.name)
    + '</strong><div id="staff-report-branch"></div></div>'
    + '<details id="staff-console-navigation"><summary><span data-copy="Staff navigation">Staff navigation</span></summary><nav aria-label="'
    + roleName
    + ' sections">'
    + groups.map(([label, links]) =>
      '<div class="staff-console-group"><p>' + ui(label) + '</p>'
      + links.map(([name, title, path]) => '<a href="' + basePath + '/' + name.toLowerCase()
        + '" data-staff-section="' + name + '">' + adminIcon(path) + ui(sectionLabel(name, title))
        + '<span class="staff-nav-count" hidden></span></a>').join('') + '</div>').join('')
    + '</nav></details><div class="staff-account"><span class="staff-avatar" aria-hidden="true">'
    + roleName[0] + '</span><strong>' + roleName
    + '</strong><div class="staff-account-actions"><button type="button" class="button light small" data-logout aria-label="Sign out" data-copy-aria-label="Sign out" title="Sign out" data-copy-title="Sign out">'
    + adminIcon('M10 4h9v16h-9M4 12h11m-4-4 4 4-4 4') + '</button></div></div></aside>';
  shell(
    '<main class="wrap staff staff-console" data-role="' + esc(state.data.role) + '">' + sidebar
    + '<div class="staff-workspace"><section class="board-title"><div><p class="staff-location" id="staff-restaurant"></p><h1 id="staff-heading" tabindex="-1"></h1><p id="staff-view-summary" class="muted"></p></div>'
    + '<div class="staff-meta"><span id="staff-live" class="live-status" hidden><span data-copy="Live">Live</span></span><span id="staff-clock" hidden></span><span id="staff-last-sync" class="staff-location" hidden></span><button class="button light small" type="button" id="kitchen-sound" data-sound aria-pressed="false" hidden><span data-copy="Kitchen sounds">Kitchen sounds</span></button></div></section>'
    + '<p class="connection-notice" id="staff-connection" role="status" hidden></p>'
    + '<section id="staff-content"></section></div><dialog id="staff-dialog" aria-labelledby="staff-dialog-title"></dialog></main>'
  );
  const staffNavigation = document.querySelector('#staff-console-navigation');
  const desktopStaff = matchMedia('(min-width: 64rem)');
  const reportBranch = document.querySelector('#staff-report-branch');
  root.classList.add('staff-console-root');
  const theme = root.querySelector('.top [data-theme-toggle]');
  const language = root.querySelector('.top .language-control');
  if (theme && language) root.querySelector('.staff-account-actions').prepend(language, theme);

  const syncNavigation = () => {
    staffNavigation.open = desktopStaff.matches;
  };

  desktopStaff.addEventListener('change', syncNavigation);
  syncNavigation();
  const content = document.querySelector('#staff-content');
  const dialog = document.querySelector('#staff-dialog');
  const heading = document.querySelector('#staff-heading');
  const summary = document.querySelector('#staff-view-summary');
  const navLinks = document.querySelectorAll('[data-staff-section]');
  const live = document.querySelector('#staff-live');
  const clock = document.querySelector('#staff-clock');
  const lastSync = document.querySelector('#staff-last-sync');
  const soundButton = document.querySelector('#kitchen-sound');

  function updateStaffContext() {
    document.querySelector('#staff-context-name').textContent = state.data.name;
    const kitchenCount = state.data.orders.filter(order => order.kitchenReleased
      && order.status === 'received').length;
    const serviceCount = state.data.orders.filter(order => order.awaitingServiceApproval
      || order.status === 'ready').length + state.data.assistance.length;
    for (const [section, count] of [['Kitchen', kitchenCount], ['Service', serviceCount]]) {
      const marker = staffNavigation.querySelector('[data-staff-section="' + section + '"] .staff-nav-count');
      if (!marker) continue;
      marker.hidden = !count;
      marker.textContent = String(count);
    }
  }

  function updateHeading() {
    const title = state.denied ? 'Staff access' : titleOf(state.active);
    document.title = title + ' | KusinaFlow';
    document.querySelector('#staff-restaurant')
      .textContent = state.data.name + (state.data.demo ? ' · Demo restaurant' : '');
    setCopy(heading, title);
    if (isAdmin) {
      const workspace = content.closest('.staff-workspace');
      workspace.classList.toggle('admin-insights', !state.denied && state.active === 'Analytics');
      if (state.denied || state.active !== 'Analytics') reportBranch.replaceChildren();
    }
    updateStaffContext();
    setCopy(summary, state.denied ? '' : summaryOf(state.active));
    summary.hidden = !summary.textContent;
    live.hidden = state.denied || !['Service', 'Kitchen'].includes(state.active)
      || !document.querySelector('#staff-connection').hidden;
    clock.hidden = state.denied || state.active !== 'Kitchen';
    updateStatus();
    for (const link of navLinks) {
      if (!state.denied && link.dataset.staffSection === state.active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  }

  function staffDestination(url) {
    if (url.origin !== location.origin || url.hash) return null;
    const path = url.pathname.replace(/\/$/, '');
    if (path === '/kitchen' && state.data.role !== 'service') return { view: 'kitchen' };
    if (path === '/admin/sales' && state.data.role === 'admin') return { view: 'analytics' };
    if (path === basePath) return {};
    if (!path.startsWith(basePath + '/')) return null;
    const section = path.slice(basePath.length + 1);

    return /^[a-z-]+$/.test(section) ? { view: section } : null;
  }

  function navigateStaff(url, target, push) {
    if (push && url.href !== location.href) history.pushState(null, '', url);
    state.denied = Boolean(target.view && !resolveView(target.view));
    state.active = resolveView(target.view) || allowed[0];
    if (state.active === 'Menu') state.selectedMenu = menuFromUrl(url);
    if (dialog.open) dialog.close();
    disconnectSales();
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
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey
      || event.shiftKey || event.altKey
      || link.hasAttribute('download') || link.target && link.target !== '_self') return;
    const url = new URL(link.href);
    const target = staffDestination(url);
    if (!target) return;
    event.preventDefault();
    if (url.href !== location.href) navigateStaff(url, target, true);
  });

  function renderDenied() {
    content.innerHTML =
      '<section class="empty"><h2><span data-copy="Permission denied">Permission denied</span></h2><p><span data-copy="Your staff role can’t open this page.">Your staff role can’t open this page.</span></p><a class="button" href="/staff/'
      + slug
      + '"><span data-copy="Return to your staff dashboard">Return to your staff dashboard</span></a></section>';

    return;
  }

  return {
    basePath, navigateStaff, updateHeading, updateStaffContext, renderDenied,
    elements: { content, dialog, heading, live, clock, lastSync, soundButton, reportBranch }
  };
}
