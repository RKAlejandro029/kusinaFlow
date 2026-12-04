export function restaurantMenus(state) {
  return [{ id: 'default', name: state.menuName || 'Main menu' }, ...(state.menus || [])];
}

export function branchCatalog(state, branch) {
  const menuId = branch?.menuId || 'default';
  const categories = state.categories.filter(row => (row.menuId || 'default') === menuId);
  const categoryIds = new Set(categories.map(row => row.id));
  return { ...state, categories, menu: state.menu.filter(row => categoryIds.has(row.category)) };
}

export function orderingMessage(branch, now = Date.now()) {
  if (branch?.orderingPaused) return 'Ordering is paused at this branch. Please ask a staff member for help.';
  const { opensAt, closesAt } = branch || {};
  if (!opensAt || !closesAt) return '';
  const localTime = new Date(now + 8 * 3600000).toISOString().slice(11, 16);
  const open = opensAt < closesAt ? localTime >= opensAt && localTime < closesAt
    : localTime >= opensAt || localTime < closesAt;
  return open ? '' : 'This branch is outside its ordering hours (' + opensAt + '–' + closesAt + ' Philippine time).';
}
