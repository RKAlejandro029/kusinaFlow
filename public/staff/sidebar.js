// Role-aware sidebar markup, collapsed layout and icon motion. Navigation is handled by the page controller.
import { adminGroups, adminIcon } from './shared.js';
import { esc } from '../shared/formatting.js';
import { ui } from '../i18n.js';

// Return role-filtered links and account controls for the staff shell. The
// controller intercepts eligible links and switches screens without reloading.
// Service uses its simpler layout; role filtering here is display, not security.
export function renderSidebar({ data, allowed, isAdmin, roleName, basePath }) {
  const groups = adminGroups.map(([label, links]) => [label, links.filter(([name]) => allowed.includes(name))]).filter(([, links]) => links.length);
  const sectionLabel = (name, label) => !isAdmin && name === 'Tables' ? 'Tables' : label;
  const primary = ['Overview', 'Kitchen', 'Service', 'Orders'];
  const mobileLink = ([name, title, path]) => '<a href="' + basePath + '/' + name.toLowerCase() + '" data-staff-section="' + name + '">' + adminIcon(path) + '<span>' + ui(name === 'Overview' ? 'Overview' : name === 'Service' ? 'Service' : title) + '</span></a>';
  const mobile = !isAdmin ? '' : '<nav class="staff-mobile-nav" aria-label="Admin navigation">'
    + groups.flatMap(([, links]) => links).filter(([name]) => primary.includes(name)).map(mobileLink).join('')
    + '<button type="button" data-staff-more aria-haspopup="dialog" aria-expanded="false" aria-controls="staff-more">' + adminIcon('M4 6h16M4 12h16M4 18h16') + ui('More') + '</button></nav>'
    + '<dialog id="staff-more" aria-labelledby="staff-more-title"><div class="modal-head"><h2 id="staff-more-title">' + ui('More') + '</h2><button type="button" class="button light" data-close-more aria-label="Close dialog">×</button></div><nav aria-label="Restaurant management">'
    + groups.filter(([, links]) => links.some(([name]) => !primary.includes(name))).map(([label, links]) => '<div class="staff-console-group"><p>' + ui(label) + '</p>' + links.filter(([name]) => !primary.includes(name)).map(mobileLink).join('') + '</div>').join('') + '</nav></dialog>';
  return '<aside class="staff-rail"><div class="staff-console-brand"><a class="brand" aria-label="KusinaFlow" href="' + basePath + '"><img src="/logo.svg" width="48" height="48" alt=""><span>Kusina<b>Flow</b></span></a>'
    + (data.role === 'service' ? '' : '<button class="rail-toggle" type="button" aria-label="Collapse sidebar" title="Collapse sidebar" aria-expanded="true">' + adminIcon('M14 6l-6 6 6 6') + '</button>') + '</div>'
    + '<div class="staff-context"><strong id="staff-context-name">' + esc(data.name) + '</strong><div id="staff-report-branch"></div></div>'
    + '<details id="staff-console-navigation"><summary><span data-copy="Staff navigation">Staff navigation</span></summary><nav aria-label="' + roleName + ' sections">' + groups.map(([label, links]) =>
      '<div class="staff-console-group"><p>' + ui(label) + '</p>' + links.map(([name, title, path]) => '<a href="' + basePath + '/' + name.toLowerCase()
        + '" data-staff-section="' + name + '" title="' + esc(sectionLabel(name, title)) + '" aria-label="' + esc(sectionLabel(name, title)) + '">' + adminIcon(path) + '<span class="staff-nav-label">' + ui(sectionLabel(name, title)) + '</span><span class="staff-nav-count" hidden></span></a>').join('') + '</div>').join('')
    + '</nav></details>'
    + '<div class="staff-account"><span class="staff-avatar" aria-hidden="true">' + roleName[0] + '</span><strong>' + roleName
    + '</strong><div class="staff-account-actions"><button type="button" class="button light small" data-logout aria-label="Sign out" data-copy-aria-label="Sign out" title="Sign out" data-copy-title="Sign out">'
    + adminIcon('M10 4h9v16h-9M4 12h11m-4-4 4 4-4 4') + '</button></div></div>' + mobile + '</aside>';
}

// Bind collapse behavior once after mounting the shell. Read/store the user's
// local collapsed preference, adapt to the desktop breakpoint and animate icons.
// Cancel previous animations before a new toggle so rapid clicks do not stack
// competing transforms. This changes layout only, not the active staff route.
export function initializeSidebar({ root, data, staffNavigation, desktopStaff, consoleRoot }) {
  const more = root.querySelector('#staff-more');
  const moreButton = root.querySelector('[data-staff-more]');
  moreButton?.addEventListener('click', () => { more.showModal(); moreButton.setAttribute('aria-expanded', 'true'); });
  more?.addEventListener('click', event => { if (event.target.closest('[data-close-more],a')) more.close(); });
  more?.addEventListener('close', () => moreButton.setAttribute('aria-expanded', 'false'));
  matchMedia('(min-width:40rem)').addEventListener('change', event => { if (event.matches && more?.open) more.close(); });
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
    if (desktopStaff.matches && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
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
}
