const line = (size = '') => '<span class="placeholder-line ' + size + '"></span>';
const card = '<div class="placeholder-card">' + line() + line('short') + '</div>';
const dish = '<div class="dish placeholder-dish"><span class="placeholder-photo"></span><div>' + line() + line('short') + '</div><span class="placeholder-action"></span></div>';

export function loadingMarkup(path) {
  const [route, , view] = path.split('/').filter(Boolean);
  const staff = ['staff', 'kitchen', 'admin'].includes(route);
  const kitchen = route === 'kitchen' || (route === 'staff' && view === 'kitchen');
  const table = route === 'r' || route === 'restaurant';
  const auth = ['login', 'register', 'forgot-password', 'reset-password', 'table'].includes(route);
  const sales = route === 'admin' || (route === 'staff' && view === 'analytics');
  const title = kitchen ? 'Loading kitchen orders' : staff ? 'Loading staff workspace' : auth ? 'Opening the form' : 'Loading the menu';
  let contents;
  if (auth) {
    contents = '<div class="wrap auth"><div class="auth-card placeholder-auth">' + line('heading short') + line() + card.repeat(2)
      + '<span class="placeholder-action"></span></div></div>';
  } else if (staff) {
    const columns = kitchen ? '<div class="kitchen-grid">' + ('<div class="kitchen-column">' + line('short') + card + '</div>').repeat(3) + '</div>'
      : '<div class="placeholder-stats">' + card.repeat(sales ? 5 : 4) + '</div><div class="placeholder-card">' + line('short') + line() + line() + '</div>';
    contents = '<div class="wrap staff" data-role="' + (kitchen ? '' : 'admin') + '"><div class="placeholder-nav">' + line('short').repeat(4)
      + '</div><div class="staff-workspace"><div class="board-title"><div>' + line('short') + line('heading') + '</div></div>' + columns + '</div></div>';
  } else {
    contents = '<div class="wrap guest' + (table ? ' table-guest' : '') + '"><div class="menu-head"><div>' + line('short') + line('heading') + '</div></div>'
      + (table ? '<div class="placeholder-search"></div><div class="placeholder-nav">' + line('short').repeat(4) + '</div>' : '')
      + '<div class="dish-grid">' + dish.repeat(6) + '</div>'
      + (table ? '<div class="guest-navigation">' + line('short').repeat(2) + '</div>' : '') + '</div>';
  }
  return '<div class="loading-frame">'
    + '<header class="top"><div class="top-inner"><a class="brand" href="/"><img src="/logo.svg" width="34" height="34" alt="">'
    + '<span>Kusina<b>Flow</b></span></a></div></header>'
    + '<p class="sr-only" role="status">' + title + '.</p><div aria-hidden="true">' + contents + '</div></div>';
}
